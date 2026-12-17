import { randomUUID } from "node:crypto";
import type { Prisma } from "@/app/generated/prisma/client";
import { ApiError, POLICY, hashPayload, validatePolicy, type Detection } from "./contract";

export type IngestConfig = {
  satgasIds: string[];
  formalReport: null | { pelaporId: string; kategoriId: string };
};
export const AI_NOTIFICATION_TYPE = "INCIDENT_ALERT";
type Receipt = {
  eventId: string; payloadHash: string; deteksiAIId: string;
  incidentId: string; laporanId: string | null; disposition: "CREATED" | "GROUPED"; notificationCount: number;
};

export function readConfig(
  env: Partial<NodeJS.ProcessEnv> = process.env
) {
  const satgasIds = [...new Set((env.AI_SATGAS_IDS ?? "").split(",").map(s => s.trim()).filter(Boolean))];
  if (!satgasIds.length || satgasIds.length > 100) throw new ApiError(503, "RECIPIENTS_NOT_CONFIGURED");
  const formalReport = env.AI_CREATE_FORMAL_REPORT === "true"
    ? { pelaporId: env.AI_SYSTEM_PELAPOR_ID ?? "", kategoriId: env.AI_NEUTRAL_KATEGORI_ID ?? "" }
    : null;
  if (formalReport && (!formalReport.pelaporId || !formalReport.kategoriId))
    throw new ApiError(503, "FORMAL_REPORT_NOT_CONFIGURED");
  return { satgasIds, formalReport };
}

function result(r: Receipt, duplicate: boolean) {
  return {
    ok: true, disposition: duplicate ? "DUPLICATE" : r.disposition, eventId: r.eventId,
    deteksiAIId: r.deteksiAIId, incidentAlertId: r.incidentId, laporanId: r.laporanId,
    notificationCount: duplicate ? 0 : r.notificationCount, originalDisposition: r.disposition,
  };
}

// Separate notification trigger. Called exactly once for a newly created alert,
// inside the same transaction as the alert. No email/push is implied by TERKIRIM.
export async function createIncidentNotifications(
  tx: Prisma.TransactionClient, cfg: IngestConfig, incidentId: string, laporanId: string | null,
) {
  const recipients = await tx.satgasPPKS.findMany({
    where: { idSatgasPPKS: { in: cfg.satgasIds } }, select: { idSatgasPPKS: true },
  });
  if (recipients.length !== cfg.satgasIds.length)
    throw new ApiError(503, "RECIPIENT_MAPPING_INVALID");
  const created = await tx.notifikasi.createMany({
    data: recipients.map(r => ({
      judul: "Indikasi bantuan AI",
      pesan: "Ada indikasi baru yang perlu ditinjau oleh Satgas PPKS.",
      tipe: AI_NOTIFICATION_TYPE, incidentAlertId: incidentId, laporanId,
      satgasId: r.idSatgasPPKS, pelaporId: null, isRead: false,
    })),
  });
  if (created.count !== recipients.length) throw new Error("NOTIFICATION_COUNT_MISMATCH");
  await tx.incidentAlert.update({ where: { idIncident: incidentId }, data: { statusPengiriman: "TERKIRIM" } });
  return created.count;
}

export async function ingest(tx: Prisma.TransactionClient, p: Detection, cfg: IngestConfig) {
  // Actual physical model name in schema/migrations is CCTV. On the user's
  // Windows MariaDB lower_case_table_names=1 resolves the dumped cctv table as well.
  // All other domain access uses the real Prisma delegates, not raw table names.
  const locked = await tx.$queryRaw<{ idCCTV: string }[]>`SELECT idCCTV FROM \`CCTV\` WHERE idCCTV=${p.cctvId} FOR UPDATE`;
  if (!locked.length) throw new ApiError(404, "CAMERA_NOT_FOUND");
  const camera = await tx.cCTV.findUnique({
    where: { idCCTV: p.cctvId }, select: { idCCTV: true, lokasiId: true, posisi: true, isAktif: true },
  });
  if (!camera || camera.idCCTV !== p.cctvId) throw new ApiError(404, "CAMERA_NOT_FOUND");
  const hash = hashPayload(p);
  const receipt = await tx.aiIngestReceipt.findUnique({ where: { eventId: p.eventId } });
  if (receipt) {
    if (receipt.payloadHash !== hash) throw new ApiError(409, "EVENT_ID_CONFLICT");
    return { httpStatus: 200, body: result(receipt, true) };
  }
  if (!camera.isAktif) throw new ApiError(422, "CAMERA_INACTIVE");
  const now = new Date();
  validatePolicy(p, now.getTime());
  const received = await tx.aiIngestReceipt.count({
    where: { cctvId: camera.idCCTV, receivedAt: { gte: new Date(now.getTime() - 60_000) } },
  });
  if (received >= POLICY.maxPerMinute) throw new ApiError(429, "CAMERA_RATE_LIMIT", 10);

  const recent = await tx.aiIngestReceipt.findFirst({
    where: {
      cctvId: camera.idCCTV, jenisIsyarat: p.jenisIsyarat, disposition: "CREATED",
      receivedAt: { gte: new Date(now.getTime() - POLICY.cooldownSeconds * 1000) }
    },
    orderBy: [{ receivedAt: "desc" }, { eventId: "desc" }],
    select: { incidentId: true },
  });
  // Lock the existing incident too. Manual review can't change PENDING between
  // this decision and commit; never group into an already reviewed incident.
  let existing: { idIncident: string; laporanId: string | null } | null = null;
  if (recent) {
    const rows = await tx.$queryRaw<{ idIncident: string }[]>`SELECT idIncident FROM \`IncidentAlert\` WHERE idIncident=${recent.incidentId} FOR UPDATE`;
    if (rows.length) {
      const alert = await tx.incidentAlert.findUnique({
        where: { idIncident: recent.incidentId }, select: { idIncident: true, laporanId: true, statusVerifikasi: true },
      });
      if (alert?.statusVerifikasi === "PENDING") existing = alert;
    }
  }

  const deteksi = await tx.deteksiAI.create({
    data: {
      waktuDeteksi: new Date(p.detectedAt), jenisIsyarat: p.jenisIsyarat,
      confidenceScore: p.confidenceScore, memenuhiThreshold: true, snapshotUrl: null, cctvId: camera.idCCTV,
    }, select: { idAI: true }
  });

  let incidentId: string, laporanId: string | null = null, notificationCount = 0;
  const disposition = existing ? "GROUPED" : "CREATED";
  if (existing) {
    incidentId = existing.idIncident; laporanId = existing.laporanId;
  } else {
    if (cfg.formalReport) {
      const { pelaporId, kategoriId } = cfg.formalReport;
      const [actor, category] = await Promise.all([
        tx.pelapor.findUnique({ where: { idPelapor: pelaporId }, select: { idPelapor: true, email: true, nimNip: true } }),
        tx.kategoriKasus.findUnique({ where: { idKategori: kategoriId }, select: { idKategori: true, nama: true } }),
      ]);
      // Require the dedicated neutral category explicitly selected by admin.
      // A normal category (e.g. sexual violence) must never be assigned from gesture alone.
      if (!actor || actor.email !== "ai-system@invalid.invalid" || actor.nimNip !== "SYSTEM-AI" ||
        !category || category.nama !== "Indikasi AI — Belum Terverifikasi")
        throw new ApiError(503, "FORMAL_REPORT_MAPPING_INVALID");
      const nomorKasus = `SS-${now.toISOString().slice(0, 10).replaceAll("-", "")}-AI-${randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
      const report = await tx.laporan.create({
        data: {
          nomorKasus, jenis: "EMERGENCY",
          kronologi: "Indikasi isyarat permintaan bantuan dari AI. Belum diverifikasi; bukan bukti kekerasan.",
          keteranganTambahan: "Laporan otomatis oleh akun sistem AI. Identitas subjek belum diketahui.",
          waktuKejadian: new Date(p.detectedAt), detailLokasi: camera.posisi,
          isAnonim: true, tingkatUrgensi: "TINGGI", status: "DITERIMA",
          pelaporId, kategoriId, lokasiId: camera.lokasiId,
        }, select: { idLaporan: true }
      });
      laporanId = report.idLaporan;
    }
    const alert = await tx.incidentAlert.create({
      data: {
        deteksiAIId: deteksi.idAI, laporanId, statusVerifikasi: "PENDING", statusPengiriman: "BELUM_DIKIRIM",
      }, select: { idIncident: true }
    });
    incidentId = alert.idIncident;
    notificationCount = await createIncidentNotifications(tx, cfg, incidentId, laporanId);
  }

  const r = await tx.aiIngestReceipt.create({
    data: {
      eventId: p.eventId, payloadHash: hash, cctvId: camera.idCCTV, jenisIsyarat: p.jenisIsyarat,
      deteksiAIId: deteksi.idAI, incidentId, laporanId, disposition, notificationCount,
      payload: JSON.parse(JSON.stringify(p)), receivedAt: now,
    }
  });
  return { httpStatus: disposition === "CREATED" ? 201 : 200, body: result(r, false) };
}
