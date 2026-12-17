import { z } from "zod";

export const liveCameraSchema = z.object({
  idCCTV: z.string(),
  kodeKamera: z.string(),
  posisi: z.string(),
  namaGedung: z.string(),
  area: z.string(),
  isAktif: z.boolean(),
  status: z.enum(["LIVE", "OFFLINE", "NONAKTIF"]),
});

export const liveListSchema = z.object({
  success: z.literal(true),
  data: z.object({ cameras: z.array(liveCameraSchema) }),
});

export type LiveCamera = z.infer<typeof liveCameraSchema>;
