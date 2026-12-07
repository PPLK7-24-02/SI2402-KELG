import { z } from "zod";

// Logical database mapping only. Physical device IDs always come from the browser.
export const CAPTURE_CAMERA_ID = "us06-demo-cam-a1";
export const CAPTURE_CAMERA_CODE = "SIM-US06-A-01";
export const CAPTURE_MAX_MS = 60_000;
export const CAPTURE_MAX_BYTES = 20 * 1024 * 1024;
export const beginCaptureSchema = z.object({ laporanId: z.string().min(1).max(30), cctvId: z.literal(CAPTURE_CAMERA_ID), key: z.uuid() }).strict();
export const savedCaptureSchema = z.object({
  idRekaman: z.string(), waktuMulai: z.iso.datetime(), waktuAkhir: z.iso.datetime(), mimeType: z.enum(["video/mp4", "video/webm"]),
});
export type SavedCapture = z.infer<typeof savedCaptureSchema>;
export function captureMime(value: string) {
  const base = value.split(";", 1)[0].trim().toLowerCase();
  return base === "video/mp4" || base === "video/webm" ? base : null;
}
export function cameraConstraints(choice: string): MediaStreamConstraints {
  const video: MediaTrackConstraints = choice.startsWith("device:") ? { deviceId: { exact: choice.slice(7) } }
    : { facingMode: { ideal: choice === "environment" ? "environment" : "user" } };
  return { video, audio: false };
}
export function preferredRecorderMime(supports: (type: string) => boolean) {
  return ["video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find(supports);
}
export function captureSearchRange(item: SavedCapture) {
  const offset = 7 * 3600000;
  const start = new Date(new Date(item.waktuMulai).getTime() + offset);
  const end = new Date(new Date(item.waktuAkhir).getTime() + offset);
  const date = end.toISOString().slice(0, 10);
  const begin = start.toISOString().slice(0, 10) === date ? start.toISOString().slice(11, 19) : "00:00:00";
  const roundedEnd = new Date(Math.ceil(end.getTime() / 1000) * 1000);
  const finish = roundedEnd.toISOString().slice(0, 10) === date ? roundedEnd.toISOString().slice(11, 19) : "23:59:59";
  return { tanggal: date, mulai: begin, akhir: finish };
}
