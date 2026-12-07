import prisma from "@/lib/prisma";
import type { StatusLaporanValue } from "./components/types";
import {
  AUDIT_CATEGORY_CONFIG,
  AUDIT_ROLE_LABEL,
  buildAuditActivitiesFromRaw,
  classifyRiwayatCategory,
  sortAuditActivities,
  type AuditActivityCategory,
  type AuditActivityItem,
  type AuditActor,
  type AuditActorRole,
  type AuditSortOrder,
  type RawAuditSourceRow,
} from "./audit-constants";

export {
  AUDIT_CATEGORY_CONFIG,
  AUDIT_ROLE_LABEL,
  buildAuditActivitiesFromRaw,
  classifyRiwayatCategory,
  sortAuditActivities,
};
export type {
  AuditActivityCategory,
  AuditActivityItem,
  AuditActor,
  AuditActorRole,
  AuditSortOrder,
  RawAuditSourceRow,
};

/**
 * Append-only audit trail recorder (AC-01 & AC-04).
 * Sengaja TIDAK menyediakan fungsi update atau delete demi menjaga immutability log audit.
 */
export async function recordAuditActivity({
  laporanId,
  satgasId,
  jenisAktivitas,
  statusLama = null,
  statusBaru = null,
  catatan = null,
  db = prisma,
}: {
  laporanId: string;
  satgasId: string;
  jenisAktivitas: string;
  statusLama?: StatusLaporanValue | null;
  statusBaru?: StatusLaporanValue | null;
  catatan?: string | null;
  db?: typeof prisma;
}) {
  const cleanJenis = jenisAktivitas.trim().slice(0, 150);
  if (!laporanId.trim() || !satgasId.trim() || !cleanJenis) {
    throw new Error("Metadata aktivitas audit (laporanId, satgasId, jenisAktivitas) wajib diisi.");
  }

  const cleanCatatan = catatan ? catatan.trim().slice(0, 1000) : null;

  return db.riwayatPenanganan.create({
    data: {
      laporanId: laporanId.trim(),
      satgasId: satgasId.trim(),
      jenisAktivitas: cleanJenis,
      statusLama,
      statusBaru,
      catatan: cleanCatatan && cleanCatatan.length > 0 ? cleanCatatan : null,
    },
    select: {
      idRiwayat: true,
      jenisAktivitas: true,
      statusLama: true,
      statusBaru: true,
      catatan: true,
      createdAt: true,
      satgasId: true,
      satgas: { select: { nama: true } },
    },
  });
}

/**
 * Read-only audit trail fetcher dari database asli (AC-01, AC-02, AC-04).
 */
export async function getAuditTrailByLaporanId(
  idLaporan: string,
  db = prisma
): Promise<{ ok: true; activities: AuditActivityItem[] } | { ok: false }> {
  const cleanId = idLaporan.trim();
  if (!cleanId || cleanId.length > 30) {
    return { ok: true, activities: [] };
  }

  try {
    const raw = await db.laporan.findUnique({
      where: { idLaporan: cleanId },
      select: {
        idLaporan: true,
        nomorKasus: true,
        isAnonim: true,
        pelaporId: true,
        createdAt: true,
        pelapor: { select: { nama: true } },
        riwayatPenanganan: {
          orderBy: [{ createdAt: "desc" }, { idRiwayat: "desc" }],
          select: {
            idRiwayat: true,
            jenisAktivitas: true,
            statusLama: true,
            statusBaru: true,
            catatan: true,
            createdAt: true,
            satgasId: true,
            satgas: { select: { nama: true } },
          },
        },
        buktiLaporan: {
          orderBy: { uploadAt: "desc" },
          select: {
            idBukti: true,
            namaFile: true,
            tipeFile: true,
            uploadAt: true,
            pelaporId: true,
          },
        },
        buktiCCTV: {
          orderBy: { tanggalRekaman: "desc" },
          select: {
            idBuktiCCTV: true,
            tanggalRekaman: true,
            catatan: true,
            cctv: { select: { kodeKamera: true, posisi: true } },
          },
        },
        hasilPemeriksaan: {
          orderBy: { tanggalPemeriksaan: "desc" },
          select: {
            idHasil: true,
            tanggalPemeriksaan: true,
            hasil: true,
            keputusan: true,
            kesimpulan: true,
            tindakLanjut: true,
            realisasiTindakan: true,
            tanggalTindakan: true,
            detailTindakan: true,
            satgasId: true,
            satgas: { select: { nama: true } },
          },
        },
      },
    });

    if (!raw) {
      return { ok: true, activities: [] };
    }

    return {
      ok: true,
      activities: buildAuditActivitiesFromRaw(raw as unknown as RawAuditSourceRow),
    };
  } catch (error) {
    console.error("[US-11 AUDIT_TRAIL] Gagal memuat riwayat aktivitas kasus:", error);
    return { ok: false };
  }
}
