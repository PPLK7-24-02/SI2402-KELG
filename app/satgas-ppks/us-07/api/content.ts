import prisma from "@/lib/prisma";
import { CctvError, requireSatgas } from "../../us-06/server";
import { contentSchema } from "../contracts";
import { authorizeCamera } from "../server";
import { streamRecording } from "../media";

async function content(request: Request, context: { params: Promise<{ idRekaman: string }> }, head = false) {
  try {
    await requireSatgas();
    const query = new URL(request.url).searchParams;
    const parsed = contentSchema.safeParse(Object.fromEntries(query));
    const { idRekaman } = await context.params;
    if (!parsed.success || [...query].length !== 1 || !idRekaman || idRekaman.length > 30) throw new CctvError(400, "Parameter rekaman tidak valid.");
    const recording = await prisma.rekamanCCTV.findUnique({ where: { idRekaman }, select: { cctvId: true, fileUrl: true, mimeType: true } });
    if (!recording) throw new CctvError(404, "Rekaman tidak ditemukan.");
    await authorizeCamera(parsed.data.laporanId, recording.cctvId);
    try { return await streamRecording(recording.fileUrl, request.headers.get("range"), head, recording.mimeType); }
    catch { throw new CctvError(404, "File video belum dapat dimuat. Silakan hubungi pengelola rekaman."); }
  } catch (error) {
    const status = error instanceof CctvError ? error.status : 500;
    return new Response(head ? null : JSON.stringify({ success: false, message: error instanceof CctvError ? error.message : "Rekaman belum dapat diakses." }), { status, headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" } });
  }
}
export function GET(request: Request, context: { params: Promise<{ idRekaman: string }> }) { return content(request, context); }
export function HEAD(request: Request, context: { params: Promise<{ idRekaman: string }> }) { return content(request, context, true); }
