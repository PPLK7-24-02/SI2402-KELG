import { ApiError } from "./contract";
export type ReviewDecision = { statusVerifikasi:"TERVERIFIKASI"|"DITOLAK"; catatan:string };
export function parseReview(input: unknown): ReviewDecision {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new ApiError(400,"INVALID_REVIEW");
  const p=input as Record<string,unknown>;
  const status=p.statusVerifikasi, note=p.catatan;
  if ((status !== "TERVERIFIKASI" && status !== "DITOLAK") ||
      typeof note !== "string" || !note.trim() || note.trim().length > 500)
    throw new ApiError(400,"INVALID_REVIEW");
  return {statusVerifikasi:status,catatan:note.trim()};
}
export function validateId(id:string) {
  if (!/^[a-zA-Z0-9_-]{1,30}$/.test(id)) throw new ApiError(400,"INVALID_ID");
  return id;
}
