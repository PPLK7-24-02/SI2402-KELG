import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile, link, unlink, readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { getReportUploadDirectory } from "@/lib/report-files";

// Publish only complete immutable files; concurrent retries share the final name.
export async function saveCapture(bytes: Buffer, id: string, digest: string, mime: "video/mp4" | "video/webm") {
  const root = path.join(getReportUploadDirectory(), "cctv");
  await mkdir(root, { recursive: true });
  const directory = await realpath(root);
  if (!/^capture-[0-9a-f]{22}$/.test(id) || !/^[0-9a-f]{64}$/.test(digest)) throw new Error("Invalid capture identity");
  const filename = `${id}-${digest}.${mime === "video/mp4" ? "mp4" : "webm"}`;
  const target = path.join(directory, filename), temporary = path.join(directory, ".capture-" + randomUUID() + ".part");
  const hash = (value: Buffer) => createHash("sha256").update(value).digest("hex");
  let created = false;
  try {
    await writeFile(temporary, bytes, { flag: "wx", mode: 0o600 }); created = true;
    try { await link(temporary, target); }
    catch (error) {
      if (!error || typeof error !== "object" || !("code" in error) || error.code !== "EEXIST") throw error;
      const existing = await realpath(target);
      if (path.dirname(existing) !== directory || hash(await readFile(existing)) !== hash(bytes)) throw new Error("Capture file conflict");
    }
  } finally {
    // Only our unique staging file; never unlink an existing/committed recording.
    if (created) await unlink(temporary).catch(() => undefined);
  }
  return `private://cctv/${filename}`;
}
