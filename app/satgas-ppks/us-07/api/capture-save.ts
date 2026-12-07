import { createHash } from "node:crypto";
import prisma from "@/lib/prisma";
import { validEmergencyMedia } from "@/lib/report-files";
import { CctvError, requireSatgas } from "../../us-06/server";
import { CAPTURE_MAX_BYTES, captureMime } from "../capture-policy";
import { authorizeDemoCapture, boundedBody, captureDuration, captureIdentity, readCapture, requireCaptureOrigin } from "../capture-server";
import { saveCapture } from "../capture-storage";

const select = { idRekaman: true, waktuMulai: true, waktuAkhir: true, mimeType: true, captureDigest: true } as const;
const reply = (row: { idRekaman: string; waktuMulai: Date; waktuAkhir: Date; mimeType: string }, replayed: boolean) => Response.json({ success: true, data: { idRekaman: row.idRekaman, waktuMulai: row.waktuMulai, waktuAkhir: row.waktuAkhir, mimeType: row.mimeType }, replayed }, { status: replayed ? 200 : 201, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: Request) {
  let id: string | null = null, digest: string | null = null, attempted = false;
  try {
    const account = await requireSatgas(); requireCaptureOrigin(request);
    const body = await boundedBody(request);
    let form;
    try { form = await new Response(new Uint8Array(body), { headers: { "Content-Type": request.headers.get("content-type") ?? "" } }).formData(); }
    catch { throw new CctvError(400, "Data rekaman tidak valid."); }
    const names = [...form.keys()];
    if (names.length !== 3 || new Set(names).size !== 3 || names.some((name) => !["token", "durationMs", "video"].includes(name))) throw new CctvError(400, "Field rekaman tidak valid.");
    const token = form.get("token"), rawDuration = form.get("durationMs"), file = form.get("video");
    if (typeof token !== "string" || typeof rawDuration !== "string" || !(file instanceof File)) throw new CctvError(400, "Rekaman belum lengkap.");
    const ticket = readCapture(token, account.idSatgasPPKS);
    const duration = captureDuration(rawDuration, ticket);
    await authorizeDemoCapture(ticket.laporanId, ticket.cctvId);
    const mime = captureMime(file.type);
    if (!mime || !file.size || file.size > CAPTURE_MAX_BYTES) throw new CctvError(400, "Rekaman harus MP4 atau WebM, maksimal 20 MiB.");
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!validEmergencyMedia(bytes, mime)) throw new CctvError(400, "Isi file tidak sesuai format video yang didukung.");
    id = captureIdentity(ticket);
    digest = createHash("sha256").update(JSON.stringify([ticket.owner, ticket.cctvId, ticket.laporanId, ticket.startedAt, duration, mime, createHash("sha256").update(bytes).digest("hex")])).digest("hex");
    const existing = await prisma.rekamanCCTV.findUnique({ where: { idRekaman: id }, select });
    if (existing) {
      if (existing.captureDigest !== digest) throw new CctvError(409, "Identitas retry sudah dipakai untuk isi rekaman yang berbeda.");
      return reply(existing, true);
    }
    const fileUrl = await saveCapture(bytes, id, digest, mime);
    attempted = true;
    const saved = await prisma.rekamanCCTV.create({ data: {
      idRekaman: id, cctvId: ticket.cctvId, fileUrl, mimeType: mime, captureDigest: digest,
      waktuMulai: new Date(ticket.startedAt), waktuAkhir: new Date(ticket.startedAt + duration), isSimulasi: false,
    }, select });
    return reply(saved, false);
  } catch (error) {
    if (attempted && id && digest) {
      // A lost acknowledgement or concurrent retry may hide a committed INSERT.
      // Keep immutable bytes and the same identity; never delete an uncertain file.
      try {
        const committed = await prisma.rekamanCCTV.findUnique({ where: { idRekaman: id }, select });
        if (committed?.captureDigest === digest) return reply(committed, true);
        if (committed) throw new CctvError(409, "Identitas retry bertabrakan. Rekaman lama dipertahankan.");
      } catch (verification) { if (verification instanceof CctvError) error = verification; }
    }
    return Response.json({ success: false, message: error instanceof CctvError ? error.message : "Penyimpanan belum terkonfirmasi. Coba simpan lagi dengan rekaman yang sama." }, { status: error instanceof CctvError ? error.status : 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
