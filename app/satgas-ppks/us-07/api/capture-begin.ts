import { CctvError, requireSatgas } from "../../us-06/server";
import { beginCaptureSchema } from "../capture-policy";
import { authorizeDemoCapture, boundedBody, requireCaptureOrigin, signCapture } from "../capture-server";

export async function POST(request: Request) {
  try {
    const account = await requireSatgas(); requireCaptureOrigin(request);
    let input;
    try { input = beginCaptureSchema.parse(JSON.parse((await boundedBody(request, 4096)).toString("utf8"))); }
    catch (error) { if (error instanceof CctvError) throw error; throw new CctvError(400, "Parameter awal rekaman tidak valid."); }
    await authorizeDemoCapture(input.laporanId, input.cctvId);
    const startedAt = Date.now();
    const token = signCapture({ ...input, owner: account.idSatgasPPKS, startedAt, expiresAt: startedAt + 24 * 3600000 });
    return Response.json({ success: true, data: { token, waktuMulai: new Date(startedAt).toISOString() } }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return Response.json({ success: false, message: error instanceof CctvError ? error.message : "Rekaman belum dapat dimulai." }, { status: error instanceof CctvError ? error.status : 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
