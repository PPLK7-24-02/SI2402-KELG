import prisma from "@/lib/prisma";
import { CctvError } from "../us-06/server";
import { UNKNOWN_LOCATION_ID } from "../us-06/contracts";

export async function authorizeCamera(laporanId: string, cctvId: string) {
  const report = await prisma.laporan.findUnique({ where: { idLaporan: laporanId }, select: { lokasiId: true } });
  const camera = await prisma.cCTV.findUnique({ where: { idCCTV: cctvId }, select: { lokasiId: true, isAktif: true } });
  if (!report || !camera) throw new CctvError(404, "Kasus atau kamera tidak ditemukan.");
  if (!camera.isAktif || report.lokasiId === UNKNOWN_LOCATION_ID || camera.lokasiId !== report.lokasiId) {
    throw new CctvError(403, "Kamera tidak sesuai lokasi kasus.");
  }
}
