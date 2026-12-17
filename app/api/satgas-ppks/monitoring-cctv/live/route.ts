import prisma from "@/lib/prisma";
import { CctvError, requireSatgas } from "@/app/satgas-ppks/us-06/server";
import { readLiveFrame, validCameraId } from "@/app/satgas-ppks/us-06/live-source";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(req: Request) {
  try {
    await requireSatgas();
    const cctvId = new URL(req.url).searchParams.get("cctvId") ?? "";
    if (!validCameraId(cctvId)) return new Response(null, { status: 400, headers });

    const camera = await prisma.cCTV.findUnique({
      where: { idCCTV: cctvId },
      select: { idCCTV: true, isAktif: true },
    });
    if (!camera) return new Response(null, { status: 404, headers });
    if (!camera.isAktif) return new Response(null, { status: 403, headers });

    const frame = await readLiveFrame(camera.idCCTV);
    if (!frame) return new Response(null, { status: 503, headers });

    return new Response(new Uint8Array(frame), {
      status: 200,
      headers: { ...headers, "Content-Type": "image/jpeg" },
    });
  } catch (error) {
    return new Response(null, {
      status: error instanceof CctvError ? error.status : 500,
      headers,
    });
  }
}
