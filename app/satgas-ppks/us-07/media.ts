import { open, realpath } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { getReportUploadDirectory } from "@/lib/report-files";

export function byteRange(header: string | null, size: number): { start: number; end: number } | null {
  if (!header) return { start: 0, end: size - 1 };
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] ? (match[2] ? Math.min(Number(match[2]), size - 1) : size - 1) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= size) return null;
  return { start, end };
}

export async function streamRecording(fileUrl: string, rangeHeader: string | null, head: boolean, mimeType = "video/mp4") {
  const match = /^private:\/\/cctv\/([a-zA-Z0-9_-]{1,100}\.(mp4|webm))$/.exec(fileUrl);
  if (!match || !["video/mp4", "video/webm"].includes(mimeType) || mimeType !== `video/${match[2]}`) throw new Error("Invalid private recording reference");
  const root = await realpath(path.join(getReportUploadDirectory(), "cctv"));
  const filename = await realpath(path.join(root, match[1]));
  if (path.dirname(filename) !== root) throw new Error("Invalid recording path");
  const handle = await open(filename, "r");
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || !stat.size) throw new Error("Recording missing");
    const headers = new Headers({ "Content-Type": mimeType, "Accept-Ranges": "bytes", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": "inline" });
    const range = byteRange(rangeHeader, stat.size);
    if (!range) {
      await handle.close(); headers.set("Content-Range", `bytes */${stat.size}`);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Length", String(range.end - range.start + 1));
    if (rangeHeader) headers.set("Content-Range", `bytes ${range.start}-${range.end}/${stat.size}`);
    if (head) { await handle.close(); return new Response(null, { status: rangeHeader ? 206 : 200, headers }); }
    const stream = handle.createReadStream({ start: range.start, end: range.end, autoClose: true });
    return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, { status: rangeHeader ? 206 : 200, headers });
  } catch (error) { await handle.close().catch(() => undefined); throw error; }
}
