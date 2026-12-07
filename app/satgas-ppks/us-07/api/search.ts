import prisma from "@/lib/prisma";
import { CctvError, withSatgas } from "../../us-06/server";
import { searchSchema, wibRange } from "../contracts";
import { authorizeCamera } from "../server";

export async function GET(request: Request) {
  return withSatgas(async () => {
    const query = new URL(request.url).searchParams;
    const parsed = searchSchema.safeParse(Object.fromEntries(query));
    if (!parsed.success || [...query].length !== new Set(query.keys()).size) throw new CctvError(400, "Lengkapi tanggal dan rentang jam WIB yang valid.");
    const range = wibRange(parsed.data);
    if (!range) throw new CctvError(400, "Waktu akhir harus setelah waktu mulai pada tanggal yang valid.");
    await authorizeCamera(parsed.data.laporanId, parsed.data.cctvId);
    const rows = await prisma.rekamanCCTV.findMany({
      where: { cctvId: parsed.data.cctvId, waktuMulai: { lt: range.end }, waktuAkhir: { gt: range.start } },
      select: { idRekaman: true, waktuMulai: true, waktuAkhir: true, isSimulasi: true, mimeType: true, captureDigest: true },
      orderBy: [{ waktuMulai: "asc" }, { idRekaman: "asc" }], take: 101,
    });
    if (rows.length > 100) throw new CctvError(400, "Terlalu banyak rekaman. Persempit rentang pencarian.");
    return { items: rows.map(({ captureDigest, ...row }) => ({ ...row, sumber: captureDigest ? "DEMO_CAMERA" : row.isSimulasi ? "SIMULATION" : "RECORDING" })) };
  });
}
