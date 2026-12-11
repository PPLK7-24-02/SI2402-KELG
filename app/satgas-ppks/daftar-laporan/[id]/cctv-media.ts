import { open, realpath } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { getReportUploadDirectory } from "@/lib/report-files";

export type CctvVideoMime = "video/mp4" | "video/webm" | "video/quicktime";

export type ParsedCctvClipUrl =
  | { kind: "none" }
  | { kind: "direct"; url: string }
  | { kind: "private"; relativePath: string; mimeType: CctvVideoMime };

const VIDEO_EXT_MIME: Record<string, CctvVideoMime> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
};

export function getVideoMimeFromPath(targetPath: string): CctvVideoMime | null {
  const ext = path.extname(targetPath.toLowerCase());
  return VIDEO_EXT_MIME[ext] ?? null;
}

export function parseCctvClipUrl(fileUrl: string | null | undefined): ParsedCctvClipUrl {
  const trimmed = typeof fileUrl === "string" ? fileUrl.trim() : "";
  if (!trimmed) return { kind: "none" };

  const lower = trimmed.toLowerCase();
  if (lower.startsWith("ref://") || lower.startsWith("placeholder://")) {
    return { kind: "none" };
  }

  if (trimmed.startsWith("/api/") || lower.startsWith("https://") || lower.startsWith("http://")) {
    return { kind: "direct", url: trimmed };
  }

  if (!trimmed.startsWith("private://")) {
    return { kind: "none" };
  }

  const rawRel = trimmed.slice("private://".length).replace(/\\/g, "/");
  if (!rawRel || rawRel.startsWith("/") || rawRel.includes("\0")) {
    return { kind: "none" };
  }

  const segments = rawRel.split("/");
  if (
    segments.some(
      (seg) =>
        !seg ||
        seg === "." ||
        seg === ".." ||
        !/^[a-zA-Z0-9._-]+$/.test(seg)
    )
  ) {
    return { kind: "none" };
  }

  const mimeType = getVideoMimeFromPath(rawRel);
  if (!mimeType) {
    return { kind: "none" };
  }

  return {
    kind: "private",
    relativePath: rawRel,
    mimeType,
  };
}

export async function resolvePrivateCctvFilePath(
  fileUrl: string | null | undefined,
  uploadDir = getReportUploadDirectory()
): Promise<{ fullPath: string; mimeType: CctvVideoMime; size: number } | null> {
  const parsed = parseCctvClipUrl(fileUrl);
  if (parsed.kind !== "private") {
    return null;
  }

  try {
    const root = await realpath(path.resolve(uploadDir));
    const candidate = path.join(root, ...parsed.relativePath.split("/"));
    const resolved = await realpath(candidate);
    const rootPrefix = root.endsWith(path.sep) ? root : `${root}${path.sep}`;

    if (!resolved.startsWith(rootPrefix)) {
      return null;
    }

    const handle = await open(resolved, "r");
    try {
      const stats = await handle.stat();
      if (!stats.isFile() || stats.size <= 0) {
        return null;
      }
      return {
        fullPath: resolved,
        mimeType: parsed.mimeType,
        size: stats.size,
      };
    } finally {
      await handle.close().catch(() => undefined);
    }
  } catch {
    return null;
  }
}

export function parseByteRange(
  header: string | null,
  size: number
): { start: number; end: number } | null {
  if (size <= 0) return null;
  if (!header) return { start: 0, end: size - 1 };

  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) {
    return null;
  }

  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1]
    ? match[2]
      ? Math.min(Number(match[2]), size - 1)
      : size - 1
    : size - 1;

  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start < 0 ||
    start > end ||
    start >= size
  ) {
    return null;
  }

  return { start, end };
}

export async function streamPrivateCctvFile(
  fileUrl: string | null | undefined,
  rangeHeader: string | null,
  head: boolean,
  uploadDir = getReportUploadDirectory()
): Promise<Response | null> {
  const resolved = await resolvePrivateCctvFilePath(fileUrl, uploadDir);
  if (!resolved) {
    return null;
  }

  const handle = await open(resolved.fullPath, "r");
  try {
    const stats = await handle.stat();
    if (!stats.isFile() || stats.size <= 0) {
      await handle.close().catch(() => undefined);
      return null;
    }

    const headers = new Headers({
      "Content-Type": resolved.mimeType,
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    });

    const range = parseByteRange(rangeHeader, stats.size);
    if (!range) {
      await handle.close().catch(() => undefined);
      headers.set("Content-Range", `bytes */${stats.size}`);
      return new Response(null, { status: 416, headers });
    }

    headers.set("Content-Length", String(range.end - range.start + 1));
    if (rangeHeader) {
      headers.set("Content-Range", `bytes ${range.start}-${range.end}/${stats.size}`);
    }

    if (head) {
      await handle.close().catch(() => undefined);
      return new Response(null, { status: rangeHeader ? 206 : 200, headers });
    }

    const stream = handle.createReadStream({
      start: range.start,
      end: range.end,
      autoClose: true,
    });

    return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, {
      status: rangeHeader ? 206 : 200,
      headers,
    });
  } catch (error) {
    await handle.close().catch(() => undefined);
    throw error;
  }
}
