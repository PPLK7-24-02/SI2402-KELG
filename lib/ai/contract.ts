import { createHash, timingSafeEqual } from "node:crypto";

export const POLICY = { confidence: 0.77, minSamples: 3, ratio: 0.85, span: 0.765, cooldownSeconds: 30, maxPerMinute: 120, maxAgeMs: 86_400_000 };
export class ApiError extends Error {
  constructor(public status: number, public code: string, public retryAfter?: number) { super(code); }
}
export type Detection = {
  eventId: string; sessionId: string; cctvId: string; jenisIsyarat: "SIBI_B";
  eventType: "POTENTIAL_SIBI_B_REVIEW"; confidenceScore: number; detectedAt: string;
  timeSeconds: number; personId: number; hand: "L" | "R"; sourceType: "live";
  method: "v4_async_pose_wrist_geometry_temporal"; verified: false;
  evidence: { samples: number; positiveSamples: number; spanSeconds: number };
  snapshotUrl: null;
};
const record = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const number = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const integer = (x: unknown): x is number => number(x) && Number.isSafeInteger(x);
const uuid = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
export function parseDetection(input: unknown): Detection {
  const fail = () => { throw new ApiError(400, "INVALID_PAYLOAD"); };
  if (!record(input)) throw new ApiError(400, "INVALID_PAYLOAD");
  const p = input, e = p.evidence;
  if (!uuid(p.eventId) || !uuid(p.sessionId) || typeof p.cctvId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,30}$/.test(p.cctvId) || p.jenisIsyarat !== "SIBI_B" ||
      p.eventType !== "POTENTIAL_SIBI_B_REVIEW" || p.sourceType !== "live" || p.verified !== false ||
      p.method !== "v4_async_pose_wrist_geometry_temporal" ||
      !number(p.confidenceScore) || p.confidenceScore < 0 || p.confidenceScore > 1 ||
      !number(p.timeSeconds) || p.timeSeconds < 0 ||
      !integer(p.personId) || p.personId < 1 || (p.hand !== "L" && p.hand !== "R") ||
      typeof p.detectedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(p.detectedAt) ||
      !Number.isFinite(Date.parse(p.detectedAt)) || !record(e) ||
      !integer(e.samples) || e.samples < 1 || e.samples > 200 ||
      !integer(e.positiveSamples) || e.positiveSamples < 0 || e.positiveSamples > e.samples ||
      !number(e.spanSeconds) || e.spanSeconds < 0 || e.spanSeconds > 60 ||
      (p.snapshotUrl !== undefined && p.snapshotUrl !== null)) return fail() as never;
  // Explicit field order gives a stable idempotency hash.
  return {
    eventId: p.eventId.toLowerCase(), sessionId: p.sessionId.toLowerCase(), cctvId: p.cctvId,
    jenisIsyarat: p.jenisIsyarat, eventType: p.eventType, confidenceScore: p.confidenceScore,
    detectedAt: new Date(p.detectedAt).toISOString(), timeSeconds: p.timeSeconds,
    personId: p.personId, hand: p.hand, sourceType: p.sourceType,
    method: p.method, verified: p.verified,
    evidence: { samples: e.samples, positiveSamples: e.positiveSamples, spanSeconds: e.spanSeconds },
    snapshotUrl: null
  };
}
export function validatePolicy(p: Detection, now = Date.now()) {
  if (Date.parse(p.detectedAt) > now + 30_000 || Date.parse(p.detectedAt) < now - POLICY.maxAgeMs)
    throw new ApiError(422, "STALE_OR_FUTURE_EVENT");
  if (p.confidenceScore < POLICY.confidence || p.evidence.samples < POLICY.minSamples ||
      p.evidence.positiveSamples < POLICY.minSamples || p.evidence.positiveSamples / p.evidence.samples < POLICY.ratio ||
      p.evidence.spanSeconds + 0.000001 < POLICY.span)
    throw new ApiError(422, "BELOW_DETECTION_POLICY");
}
export const hashPayload = (p: Detection) => createHash("sha256").update(JSON.stringify(p)).digest("hex");
export function authenticate(header: string | null, camera: string, rawKeys: string | undefined) {
  if (!rawKeys) throw new ApiError(503, "API_NOT_CONFIGURED");
  let keys: unknown;
  try { keys = JSON.parse(rawKeys); } catch { throw new ApiError(503, "API_NOT_CONFIGURED"); }
  if (!record(keys)) throw new ApiError(503, "API_NOT_CONFIGURED");
  const key = Object.hasOwn(keys, camera) ? keys[camera] : undefined;
  if (typeof key !== "string" || key.length < 32 || key.startsWith("REPLACE_") || !header?.startsWith("Bearer "))
    throw new ApiError(401, "UNAUTHORIZED");
  const provided = header.slice(7);
  const digest = (s: string) => createHash("sha256").update(s).digest();
  if (!timingSafeEqual(digest(key), digest(provided))) throw new ApiError(401, "UNAUTHORIZED");
}
