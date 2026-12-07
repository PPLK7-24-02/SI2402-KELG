import { z } from "zod";

export const idSchema = z.string().min(1).max(30);
export const caseQuerySchema = z.object({
  q: z.string().trim().max(100).default(""),
  cursor: idSchema.optional(),
}).strict();

export const caseSchema = z.object({
  idLaporan: idSchema,
  nomorKasus: z.string(),
});
export const casePageSchema = z.object({
  items: z.array(caseSchema),
  nextCursor: idSchema.nullable(),
});
export const locationSchema = z.object({
  idLokasi: idSchema,
  namaGedung: z.string(),
  area: z.string(),
});
export const cameraSchema = z.object({
  idCCTV: idSchema,
  kodeKamera: z.string(),
  posisi: z.string(),
});
export const cameraResultSchema = z.object({
  laporan: caseSchema.extend({ detailLokasi: z.string() }),
  lokasi: locationSchema.nullable(),
  mapping: z.enum(["MAPPED", "UNMAPPED"]),
  cameras: z.array(cameraSchema),
});

export type CaseOption = z.infer<typeof caseSchema>;
export type CameraResult = z.infer<typeof cameraResultSchema>;

export const UNKNOWN_LOCATION_ID = "lok-emergency-unknown";
