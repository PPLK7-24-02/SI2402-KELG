import type { StatusLaporanValue } from "./components/types";
import { getStatusLabel } from "./constants";

export type AuditActivityCategory =
  | "PERUBAHAN_STATUS"
  | "PENAMBAHAN_BUKTI"
  | "PENGHAPUSAN_BUKTI"
  | "PERUBAHAN_HASIL_PEMERIKSAAN"
  | "PERUBAHAN_KEPUTUSAN"
  | "PERUBAHAN_TINDAKAN_LANJUTAN"
  | "LAPORAN_MASUK"
  | "AKTIVITAS_LAINNYA";

export type AuditActorRole = "SATGAS" | "PELAPOR" | "SISTEM";

export type AuditSortOrder = "desc" | "asc";

export interface AuditActor {
  id: string;
  nama: string;
  role: AuditActorRole;
}

export interface AuditActivityItem {
  idAktivitas: string;
  kategori: AuditActivityCategory;
  jenisAktivitas: string;
  ringkasan: string;
  catatan: string | null;
  timestamp: string;
  pelaku: AuditActor;
  sumber:
    | "RIWAYAT_PENANGANAN"
    | "BUKTI_LAPORAN"
    | "BUKTI_CCTV"
    | "HASIL_PEMERIKSAAN"
    | "LAPORAN";
  readonly immutable: true;
}

export interface RawAuditSourceRow {
  idLaporan: string;
  nomorKasus: string;
  isAnonim: boolean;
  pelaporId: string;
  createdAt: Date;
  pelapor: {
    nama: string;
  };
  riwayatPenanganan: Array<{
    idRiwayat: string;
    jenisAktivitas: string;
    statusLama: string | null;
    statusBaru: string | null;
    catatan: string | null;
    createdAt: Date;
    satgasId: string;
    satgas: { nama: string };
  }>;
  buktiLaporan: Array<{
    idBukti: string;
    namaFile: string;
    tipeFile: string;
    uploadAt: Date;
    pelaporId: string;
  }>;
  buktiCCTV: Array<{
    idBuktiCCTV: string;
    tanggalRekaman: Date;
    catatan: string | null;
    cctv: {
      kodeKamera: string;
      posisi: string;
    };
  }>;
  hasilPemeriksaan: Array<{
    idHasil: string;
    tanggalPemeriksaan: Date;
    hasil: string;
    keputusan: string;
    kesimpulan: string;
    tindakLanjut: string;
    realisasiTindakan?: string | null;
    tanggalTindakan?: Date | null;
    detailTindakan?: string | null;
    satgasId: string;
    satgas: { nama: string };
  }>;
}

const KEPUTUSAN_LABELS: Record<string, string> = {
  TERBUKTI: "Terbukti",
  TIDAK_TERBUKTI: "Tidak Terbukti",
  TIDAK_VALID: "Tidak Valid",
  LAINNYA: "Lainnya",
};

export const AUDIT_CATEGORY_CONFIG: Record<
  AuditActivityCategory,
  { label: string; badgeClass: string }
> = {
  PERUBAHAN_STATUS: {
    label: "Perubahan Status",
    badgeClass: "border-[#bfdbfe] bg-[#eff6ff] text-[#2563eb]",
  },
  PENAMBAHAN_BUKTI: {
    label: "Penambahan Bukti",
    badgeClass: "border-[#bbf7d0] bg-[#f0fdf4] text-[#16a34a]",
  },
  PENGHAPUSAN_BUKTI: {
    label: "Penghapusan Bukti",
    badgeClass: "border-[#fecaca] bg-[#fef2f2] text-[#dc2626]",
  },
  PERUBAHAN_HASIL_PEMERIKSAAN: {
    label: "Hasil Pemeriksaan",
    badgeClass: "border-[#ddd6fe] bg-[#f5f3ff] text-[#7c3aed]",
  },
  PERUBAHAN_KEPUTUSAN: {
    label: "Keputusan",
    badgeClass: "border-[#fde68a] bg-[#fffbeb] text-[#d97706]",
  },
  PERUBAHAN_TINDAKAN_LANJUTAN: {
    label: "Tindakan Lanjutan",
    badgeClass: "border-[#bae6fd] bg-[#f0f9ff] text-[#0369a1]",
  },
  LAPORAN_MASUK: {
    label: "Laporan Masuk",
    badgeClass: "border-[#cceae5] bg-[#f0faf8] text-[#107b73]",
  },
  AKTIVITAS_LAINNYA: {
    label: "Aktivitas Kasus",
    badgeClass: "border-[#e2e8f0] bg-[#f8fafc] text-[#475569]",
  },
};

export const AUDIT_ROLE_LABEL: Record<AuditActorRole, string> = {
  SATGAS: "Satgas PPKS",
  PELAPOR: "Pelapor",
  SISTEM: "Sistem SAFE SPACE",
};

function truncateText(text: string, maxLength = 140): string {
  const cleaned = text.trim().replace(/\s+/g, " ");
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1)}…`;
}

export function classifyRiwayatCategory(
  jenisAktivitas: string,
  statusLama: string | null,
  statusBaru: string | null
): AuditActivityCategory {
  if (statusLama !== null || statusBaru !== null || /status/i.test(jenisAktivitas)) {
    return "PERUBAHAN_STATUS";
  }
  if (/hapus.*bukti|penghapusan.*bukti/i.test(jenisAktivitas)) {
    return "PENGHAPUSAN_BUKTI";
  }
  if (/bukti/i.test(jenisAktivitas)) {
    return "PENAMBAHAN_BUKTI";
  }
  if (/keputusan/i.test(jenisAktivitas)) {
    return "PERUBAHAN_KEPUTUSAN";
  }
  if (/tindakan/i.test(jenisAktivitas)) {
    return "PERUBAHAN_TINDAKAN_LANJUTAN";
  }
  if (/pemeriksaan|sidang/i.test(jenisAktivitas)) {
    return "PERUBAHAN_HASIL_PEMERIKSAAN";
  }
  return "AKTIVITAS_LAINNYA";
}

export function sortAuditActivities(
  activities: ReadonlyArray<AuditActivityItem>,
  order: AuditSortOrder
): AuditActivityItem[] {
  const copy = [...activities];
  copy.sort((a, b) => {
    const timeA = Date.parse(a.timestamp);
    const timeB = Date.parse(b.timestamp);
    if (timeA !== timeB) {
      return order === "desc" ? timeB - timeA : timeA - timeB;
    }
    return order === "desc"
      ? b.idAktivitas.localeCompare(a.idAktivitas)
      : a.idAktivitas.localeCompare(b.idAktivitas);
  });
  return copy;
}

export function buildAuditActivitiesFromRaw(
  raw: RawAuditSourceRow
): AuditActivityItem[] {
  const items: AuditActivityItem[] = [];

  for (const r of raw.riwayatPenanganan) {
    const kategori = classifyRiwayatCategory(
      r.jenisAktivitas,
      r.statusLama,
      r.statusBaru
    );
    let ringkasan = r.jenisAktivitas;
    if (r.statusLama && r.statusBaru) {
      ringkasan = `Status kasus berubah dari ${getStatusLabel(r.statusLama)} menjadi ${getStatusLabel(r.statusBaru)}.`;
    } else if (r.statusBaru) {
      ringkasan = `Status kasus ditetapkan menjadi ${getStatusLabel(r.statusBaru)}.`;
    }

    items.push({
      idAktivitas: `riwayat-${r.idRiwayat}`,
      kategori,
      jenisAktivitas: r.jenisAktivitas,
      ringkasan,
      catatan: r.catatan,
      timestamp: r.createdAt.toISOString(),
      pelaku: {
        id: r.satgasId,
        nama: r.satgas.nama,
        role: "SATGAS",
      },
      sumber: "RIWAYAT_PENANGANAN",
      immutable: true,
    });
  }

  const pelaporActor: AuditActor = raw.isAnonim
    ? { id: "ANONIM", nama: "Pelapor Anonim", role: "PELAPOR" }
    : { id: raw.pelaporId, nama: raw.pelapor.nama, role: "PELAPOR" };

  for (const b of raw.buktiLaporan) {
    items.push({
      idAktivitas: `bukti-${b.idBukti}`,
      kategori: "PENAMBAHAN_BUKTI",
      jenisAktivitas: "Penambahan Bukti Pendukung",
      ringkasan: `Berkas lampiran "${b.namaFile}" (${b.tipeFile}) ditambahkan ke kasus.`,
      catatan: null,
      timestamp: b.uploadAt.toISOString(),
      pelaku: pelaporActor,
      sumber: "BUKTI_LAPORAN",
      immutable: true,
    });
  }

  for (const c of raw.buktiCCTV) {
    items.push({
      idAktivitas: `cctv-${c.idBuktiCCTV}`,
      kategori: "PENAMBAHAN_BUKTI",
      jenisAktivitas: "Penambahan Referensi Bukti CCTV",
      ringkasan: `Referensi rekaman CCTV ${c.cctv.kodeKamera} (${c.cctv.posisi}) ditautkan ke kasus.`,
      catatan: c.catatan,
      timestamp: c.tanggalRekaman.toISOString(),
      pelaku: {
        id: "SATGAS",
        nama: "Petugas Satgas PPKS",
        role: "SATGAS",
      },
      sumber: "BUKTI_CCTV",
      immutable: true,
    });
  }

  for (const h of raw.hasilPemeriksaan) {
    const actor: AuditActor = {
      id: h.satgasId,
      nama: h.satgas.nama,
      role: "SATGAS",
    };

    items.push({
      idAktivitas: `pemeriksaan-${h.idHasil}`,
      kategori: "PERUBAHAN_HASIL_PEMERIKSAAN",
      jenisAktivitas: "Pencatatan Hasil Pemeriksaan",
      ringkasan: `Hasil pemeriksaan dicatat: ${truncateText(h.hasil)}`,
      catatan: h.kesimpulan ? `Kesimpulan: ${truncateText(h.kesimpulan)}` : null,
      timestamp: h.tanggalPemeriksaan.toISOString(),
      pelaku: actor,
      sumber: "HASIL_PEMERIKSAAN",
      immutable: true,
    });

    items.push({
      idAktivitas: `keputusan-${h.idHasil}`,
      kategori: "PERUBAHAN_KEPUTUSAN",
      jenisAktivitas: "Penetapan Keputusan Kasus",
      ringkasan: `Keputusan pemeriksaan ditetapkan: ${KEPUTUSAN_LABELS[h.keputusan] ?? h.keputusan}.`,
      catatan: null,
      timestamp: h.tanggalPemeriksaan.toISOString(),
      pelaku: actor,
      sumber: "HASIL_PEMERIKSAAN",
      immutable: true,
    });

    if (h.tindakLanjut || h.realisasiTindakan || h.tanggalTindakan) {
      const hasRealization = Boolean(h.realisasiTindakan);
      items.push({
        idAktivitas: `tindakan-${h.idHasil}`,
        kategori: "PERUBAHAN_TINDAKAN_LANJUTAN",
        jenisAktivitas: hasRealization
          ? "Pembaruan Realisasi Tindakan Lanjutan"
          : "Penetapan Tindakan Lanjutan",
        ringkasan: hasRealization
          ? `Realisasi tindakan: ${truncateText(h.realisasiTindakan!)}`
          : `Rencana tindak lanjut: ${truncateText(h.tindakLanjut)}`,
        catatan: h.detailTindakan ? truncateText(h.detailTindakan) : null,
        timestamp: (h.tanggalTindakan ?? h.tanggalPemeriksaan).toISOString(),
        pelaku: actor,
        sumber: "HASIL_PEMERIKSAAN",
        immutable: true,
      });
    }
  }

  items.push({
    idAktivitas: `laporan-${raw.idLaporan}`,
    kategori: "LAPORAN_MASUK",
    jenisAktivitas: "Laporan Diterima Sistem",
    ringkasan: `Laporan kasus #${raw.nomorKasus} masuk melalui sistem SAFE SPACE.`,
    catatan: null,
    timestamp: raw.createdAt.toISOString(),
    pelaku: pelaporActor,
    sumber: "LAPORAN",
    immutable: true,
  });

  return sortAuditActivities(items, "desc");
}

export type { StatusLaporanValue };
