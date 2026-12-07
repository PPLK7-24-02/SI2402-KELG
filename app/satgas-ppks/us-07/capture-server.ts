import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { CctvError } from "../us-06/server";
import { authorizeCamera } from "./server";
import { CAPTURE_CAMERA_CODE, CAPTURE_CAMERA_ID, CAPTURE_MAX_BYTES, CAPTURE_MAX_MS } from "./capture-policy";

const ticketSchema = z.object({ owner: z.string().min(1).max(30), laporanId: z.string().min(1).max(30), cctvId: z.literal(CAPTURE_CAMERA_ID), key: z.uuid(), startedAt: z.number().int().positive(), expiresAt: z.number().int().positive() }).strict();
export type CaptureTicket = z.infer<typeof ticketSchema>;
function signature(encoded: string) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new CctvError(503, "Konfigurasi sesi server belum tersedia.");
  return createHmac("sha256", secret).update("us07-camera-v1." + encoded).digest("base64url");
}
export function signCapture(ticket: CaptureTicket) {
  const body = Buffer.from(JSON.stringify(ticket)).toString("base64url");
  return body + "." + signature(body);
}
export function readCapture(token: string, owner: string, now = Date.now()) {
  const parts = token.split(".");
  if (token.length > 2048 || parts.length !== 2) throw new CctvError(400, "Tiket rekaman tidak valid.");
  const expected = Buffer.from(signature(parts[0])); const given = Buffer.from(parts[1]);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new CctvError(400, "Tiket rekaman tidak valid.");
  let parsed;
  try { parsed = ticketSchema.parse(JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"))); }
  catch { throw new CctvError(400, "Tiket rekaman tidak valid."); }
  if (parsed.owner !== owner) throw new CctvError(403, "Tiket bukan milik sesi Satgas ini.");
  if (parsed.startedAt > now + 5000 || parsed.expiresAt < now || parsed.expiresAt - parsed.startedAt !== 24 * 3600000) throw new CctvError(400, "Tiket rekaman kedaluwarsa atau tidak valid.");
  return parsed;
}
export function captureIdentity(ticket: CaptureTicket) {
  return "capture-" + createHash("sha256").update(JSON.stringify(["us07-v1", ticket.owner, ticket.key])).digest("hex").slice(0, 22);
}
export async function authorizeDemoCapture(laporanId: string, cctvId: string) {
  if (cctvId !== CAPTURE_CAMERA_ID) throw new CctvError(403, "Demo kamera hanya untuk SIM-US06-A-01.");
  await authorizeCamera(laporanId, cctvId);
  const camera = await prisma.cCTV.findUnique({ where: { idCCTV: cctvId }, select: { kodeKamera: true, lokasiId: true } });
  if (camera?.kodeKamera !== CAPTURE_CAMERA_CODE || camera.lokasiId !== "lok-us06-demo-a") throw new CctvError(403, "Pemetaan kamera demo tidak sesuai.");
}
export function requireCaptureOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const allowed = new Set([new URL(request.url).origin]);
  // Next dev may canonicalize request.url to localhost despite a 127.0.0.1
  // Host header. Match the actual HTTP host; never trust forwarded-host input.
  const host = request.headers.get("host");
  if (host) {
    try {
      const target = new URL(`${new URL(request.url).protocol}//${host}`);
      if (!target.username && !target.password && target.host === host.toLowerCase()) allowed.add(target.origin);
    } catch { /* malformed hosts never expand the allowlist */ }
  }
  if (process.env.NEXTAUTH_URL) { try { allowed.add(new URL(process.env.NEXTAUTH_URL).origin); } catch { /* invalid configured origin is never trusted */ } }
  if (!origin || !allowed.has(origin)) throw new CctvError(403, "Asal request rekaman tidak diizinkan.");
}
export async function boundedBody(request: Request, limit = CAPTURE_MAX_BYTES + 65536) {
  if (Number(request.headers.get("content-length") ?? 0) > limit) throw new CctvError(413, "Rekaman melebihi batas 20 MiB.");
  const reader = request.body?.getReader(); if (!reader) throw new CctvError(400, "Data rekaman kosong.");
  const chunks: Uint8Array[] = []; let length = 0;
  try { for (;;) { const part = await reader.read(); if (part.done) break; length += part.value.length; if (length > limit) { await reader.cancel(); throw new CctvError(413, "Rekaman melebihi batas 20 MiB."); } chunks.push(part.value); } }
  finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}
export function captureDuration(value: string, ticket: CaptureTicket, now = Date.now()) {
  const duration = Number(value);
  if (!Number.isInteger(duration) || duration < 1000 || duration > CAPTURE_MAX_MS + 2000 || ticket.startedAt + duration > now + 5000) throw new CctvError(400, "Durasi rekaman harus 1–60 detik dan sesuai waktu server.");
  return duration;
}
