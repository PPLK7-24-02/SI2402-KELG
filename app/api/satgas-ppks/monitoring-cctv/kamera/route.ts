import prisma from "@/lib/prisma";
import { withSatgas } from "@/app/satgas-ppks/us-06/server";
import { frameAvailable } from "@/app/satgas-ppks/us-06/live-source";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return withSatgas(async () => {
    const rows = await prisma.cCTV.findMany({
      select: {
        idCCTV: true,
        kodeKamera: true,
        posisi: true,
        isAktif: true,
        lokasi: { select: { namaGedung: true, area: true } },
      },
      orderBy: [{ kodeKamera: "asc" }, { idCCTV: "asc" }],
    });
    const cameras = await Promise.all(rows.map(async ({ lokasi, ...camera }) => ({
      ...camera,
      namaGedung: lokasi.namaGedung,
      area: lokasi.area,
      status: !camera.isAktif ? "NONAKTIF" :
        await frameAvailable(camera.idCCTV) ? "LIVE" : "OFFLINE",
    })));
    return { cameras };
  });
}
