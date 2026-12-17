import prisma from "@/lib/prisma";
import { ApiError, authenticate, parseDetection } from "@/lib/ai/contract";
import { ingest, readConfig } from "@/lib/ai/ingest";
export const runtime = "nodejs";

async function readBody(req: Request): Promise<unknown> {
  if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") throw new ApiError(415,"JSON_REQUIRED");
  const limit = 16_384;
  if (Number(req.headers.get("content-length") ?? 0) > limit) throw new ApiError(413,"BODY_TOO_LARGE");
  if (!req.body) throw new ApiError(400,"INVALID_JSON");
  const reader = req.body.getReader(), chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) { await reader.cancel(); throw new ApiError(413,"BODY_TOO_LARGE"); }
    chunks.push(value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new ApiError(400,"INVALID_JSON"); }
}
export async function POST(req: Request) {
  try {
    const authorization = req.headers.get("authorization");
    if (!authorization?.startsWith("Bearer ") || authorization.length > 512) throw new ApiError(401, "UNAUTHORIZED");
    const p = parseDetection(await readBody(req));
    authenticate(authorization,p.cctvId,process.env.AI_CAMERA_KEYS_JSON);
    const cfg = readConfig(process.env);
    const r = await prisma.$transaction(tx => ingest(tx,p,cfg),{isolationLevel:"ReadCommitted",maxWait:5000,timeout:10000});
    return Response.json(r.body,{status:r.httpStatus,headers:{"Cache-Control":"no-store"}});
  } catch (e) {
    if (e instanceof ApiError) return Response.json({ok:false,code:e.code},{status:e.status,headers:{"Cache-Control":"no-store",...(e.retryAfter?{"Retry-After":String(e.retryAfter)}:{})}});
    // Transaction rollback leaves no partial incident/notification. Same eventId can be retried.
    console.error("[AI ingest] transaction/request failed", e instanceof Error ? e.name : "unknown");
    return Response.json({ok:false,code:"TEMPORARY_FAILURE"},{status:503,headers:{"Retry-After":"5","Cache-Control":"no-store"}});
  }
}
