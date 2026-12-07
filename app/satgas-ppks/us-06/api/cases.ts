import prisma from "@/lib/prisma";
import { caseQuerySchema } from "../contracts";
import { CctvError, withSatgas } from "../server";

export async function GET(request: Request) {
  return withSatgas(async () => {
    const parameters = new URL(request.url).searchParams;
    const parsed = caseQuerySchema.safeParse(Object.fromEntries(parameters));
    if (new Set(parameters.keys()).size !== [...parameters].length || !parsed.success) {
      throw new CctvError(400, "Parameter pencarian kasus tidak valid.");
    }
    const { q, cursor } = parsed.data;
    const rows = await prisma.laporan.findMany({
      where: q ? { nomorKasus: { contains: q } } : {},
      select: { idLaporan: true, nomorKasus: true },
      orderBy: [{ createdAt: "desc" }, { idLaporan: "desc" }],
      take: 26,
      ...(cursor ? { cursor: { idLaporan: cursor }, skip: 1 } : {}),
    });
    const items = rows.slice(0, 25);
    return { items, nextCursor: rows.length > 25 ? items.at(-1)?.idLaporan ?? null : null };
  });
}
