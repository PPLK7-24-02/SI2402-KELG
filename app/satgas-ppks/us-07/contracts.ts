import { z } from "zod";

const id = z.string().min(1).max(30);
export const searchSchema = z.object({
  laporanId: id, cctvId: id, tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mulai: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/),
  akhir: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/),
}).strict();
export const contentSchema = z.object({ laporanId: id }).strict();
export const recordingSchema = z.object({
  idRekaman: id, waktuMulai: z.iso.datetime(), waktuAkhir: z.iso.datetime(),
  isSimulasi: z.boolean(),
  mimeType: z.enum(["video/mp4", "video/webm"]).default("video/mp4"),
  sumber: z.enum(["SIMULATION", "DEMO_CAMERA", "RECORDING"]).default("RECORDING"),
});
export const resultsSchema = z.object({ items: z.array(recordingSchema) });
export type Recording = z.infer<typeof recordingSchema>;
export type Filters = { tanggal: string; mulai: string; akhir: string };
export function wibRange(filters: Filters) {
  const start = new Date(`${filters.tanggal}T${filters.mulai.length === 5 ? filters.mulai + ":00" : filters.mulai}+07:00`);
  const end = new Date(`${filters.tanggal}T${filters.akhir.length === 5 ? filters.akhir + ":00" : filters.akhir}+07:00`);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) ||
      new Date(start.getTime() + 7 * 3600000).toISOString().slice(0, 10) !== filters.tanggal || end <= start) return null;
  return { start, end };
}
export function formatWib(iso: string) {
  return new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(new Date(iso));
}
