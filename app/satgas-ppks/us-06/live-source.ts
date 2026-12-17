import { open } from "node:fs/promises";
import path from "node:path";

export const FRAME_MAX_AGE_MS = 5000;
const MAX_FRAME_BYTES = 3 * 1024 * 1024;
export const validCameraId = (id: string) => /^[A-Za-z0-9_-]{1,30}$/.test(id);

function framePath(id: string): string | null {
  const directory = process.env.CCTV_LIVE_DIR;
  if (!validCameraId(id) || !directory || !path.isAbsolute(directory)) return null;
  return path.join(directory, `${id}.jpg`);
}

function fresh(info: { size: number; mtimeMs: number; isFile(): boolean }, now = Date.now()) {
  const age = now - info.mtimeMs;
  return info.isFile() && info.size >= 4 && info.size <= MAX_FRAME_BYTES &&
    age >= -1000 && age <= FRAME_MAX_AGE_MS;
}

// A database enabled flag is not proof of a connected camera.
export async function frameAvailable(id: string): Promise<boolean> {
  const file = framePath(id);
  if (!file) return false;
  try {
    const handle = await open(file, "r");
    try {
      const info = await handle.stat();
      if (!fresh(info)) return false;
      const head = new Uint8Array(2);
      const tail = new Uint8Array(2);
      const h = await handle.read(head, 0, 2, 0);
      const t = await handle.read(tail, 0, 2, info.size - 2);
      return h.bytesRead === 2 && t.bytesRead === 2 &&
        head[0] === 0xff && head[1] === 0xd8 &&
        tail[0] === 0xff && tail[1] === 0xd9;
    } finally { await handle.close(); }
  } catch { return false; }
}

export async function readLiveFrame(id: string): Promise<Uint8Array | null> {
  const file = framePath(id);
  if (!file) return null;
  try {
    const handle = await open(file, "r");
    try {
      const info = await handle.stat();
      if (!fresh(info)) return null;
      // A fixed-size buffer avoids reading a growing/unbounded file.
      const bytes = new Uint8Array(info.size);
      const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
      if (bytesRead !== bytes.length) return null;
      if (bytes[0] !== 0xff || bytes[1] !== 0xd8 ||
          bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) return null;
      return bytes;
    } finally { await handle.close(); }
  } catch { return null; }
}
