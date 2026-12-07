import prisma from "@/lib/prisma";
import { idSchema, UNKNOWN_LOCATION_ID } from "../contracts";
import { CctvError, withSatgas } from "../server";
type Context = { params: Promise<{ idLaporan: string }> };

export async function GET(_request: Request, context: Context) {
  return withSatgas(async () => {
    const parsed = idSchema.safeParse((await context.params).idLaporan);
    if (!parsed.success) throw new CctvError(400, "Identitas kasus tidak valid.");
    const report = await prisma.laporan.findUnique({
      where: { idLaporan: parsed.data },
      select: {
        idLaporan: true, nomorKasus: true, detailLokasi: true,
        lokasi: { select: { idLokasi: true, namaGedung: true, area: true } },
      },
    });
    if (!report) throw new CctvError(404, "Kasus tidak ditemukan.");
    const { lokasi, ...laporan } = report;
    if (!lokasi || lokasi.idLokasi === UNKNOWN_LOCATION_ID) {
      return { laporan, lokasi, mapping: "UNMAPPED", cameras: [] };
    }
    const cameras = await prisma.cCTV.findMany({
      where: { lokasiId: lokasi.idLokasi, isAktif: true },
      select: { idCCTV: true, kodeKamera: true, posisi: true },
      orderBy: [{ kodeKamera: "asc" }, { idCCTV: "asc" }],
    });
    return { laporan, lokasi, mapping: "MAPPED", cameras };
  });
}
