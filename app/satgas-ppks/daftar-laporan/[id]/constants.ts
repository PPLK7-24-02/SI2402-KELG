import type {
  JenisPenggunaValue,
  PelaporDetailDTO,
  PeranPihakValue,
  StatusLaporanValue,
  TingkatUrgensiValue,
} from "./components/types";

export const STATUS_LAPORAN_VALUES: readonly StatusLaporanValue[] = [
  "DITERIMA",
  "DIVERIFIKASI",
  "DITANGANI",
  "SELESAI",
  "TIDAK_VALID",
] as const;

export const MAX_CATATAN_LENGTH = 500;

export const STATUS_CONFIG: Record<
  StatusLaporanValue,
  {
    label: string;
    deskripsi: string;
    color: string;
    bg: string;
    dot: string;
  }
> = {
  DITERIMA: {
    label: "Diterima",
    deskripsi:
      "Laporan baru masuk melalui sistem SAFE SPACE dan menunggu peninjauan awal serta verifikasi oleh petugas Satgas PPKS.",
    color: "text-[#2563eb]",
    bg: "bg-[#eff6ff] border-[#bfdbfe]",
    dot: "bg-[#2563eb]",
  },
  DIVERIFIKASI: {
    label: "Diverifikasi",
    deskripsi:
      "Informasi awal laporan telah diverifikasi petugas dan siap dilanjutkan ke tahap penanganan kasus.",
    color: "text-[#7c3aed]",
    bg: "bg-[#f5f3ff] border-[#ddd6fe]",
    dot: "bg-[#7c3aed]",
  },
  DITANGANI: {
    label: "Ditangani",
    deskripsi:
      "Kasus telah diverifikasi dan sedang dalam proses tindak lanjut aktif oleh tim Satgas PPKS.",
    color: "text-[#0369a1]",
    bg: "bg-[#f0f9ff] border-[#bae6fd]",
    dot: "bg-[#0369a1]",
  },
  SELESAI: {
    label: "Selesai",
    deskripsi:
      "Seluruh rangkaian penanganan laporan kasus telah diselesaikan dan ditutup oleh Satgas PPKS.",
    color: "text-[#16a34a]",
    bg: "bg-[#f0fdf4] border-[#bbf7d0]",
    dot: "bg-[#16a34a]",
  },
  TIDAK_VALID: {
    label: "Tidak Valid",
    deskripsi:
      "Setelah dilakukan peninjauan, laporan dinyatakan tidak valid atau berada di luar kewenangan penanganan PPKS.",
    color: "text-[#dc2626]",
    bg: "bg-[#fef2f2] border-[#fecaca]",
    dot: "bg-[#dc2626]",
  },
};

export const URGENSI_CONFIG: Record<
  TingkatUrgensiValue,
  { label: string; color: string; dot: string }
> = {
  RENDAH: { label: "Rendah", color: "text-[#16a34a]", dot: "bg-[#22c55e]" },
  SEDANG: { label: "Sedang", color: "text-[#d97706]", dot: "bg-[#f59e0b]" },
  TINGGI: { label: "Tinggi", color: "text-[#dc2626]", dot: "bg-[#ef4444]" },
  DARURAT: { label: "Darurat", color: "text-[#9333ea]", dot: "bg-[#a855f7]" },
};

export const PERAN_CONFIG: Record<
  PeranPihakValue,
  { label: string; badgeClass: string }
> = {
  KORBAN: {
    label: "Korban",
    badgeClass: "bg-[#eff6ff] text-[#2563eb] border-[#bfdbfe]",
  },
  PELAKU: {
    label: "Terlapor",
    badgeClass: "bg-[#fef2f2] text-[#dc2626] border-[#fecaca]",
  },
  SAKSI: {
    label: "Saksi",
    badgeClass: "bg-[#fffbeb] text-[#d97706] border-[#fde68a]",
  },
  LAINNYA: {
    label: "Pihak Lainnya",
    badgeClass: "bg-[#f1f5f9] text-[#475569] border-[#cbd5e1]",
  },
};

export const JENIS_PENGGUNA_LABEL: Record<JenisPenggunaValue, string> = {
  MAHASISWA: "Mahasiswa",
  STAFF: "Staff",
  DOSEN: "Dosen",
};

export function isValidStatusLaporan(value: unknown): value is StatusLaporanValue {
  return (
    typeof value === "string" &&
    (STATUS_LAPORAN_VALUES as readonly string[]).includes(value)
  );
}

export function validateStatusUpdatePayload(
  currentStatus: StatusLaporanValue,
  body: unknown
):
  | { ok: true; statusBaru: StatusLaporanValue; catatan: string | null }
  | { ok: false; status: number; message: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      ok: false,
      status: 400,
      message: "Data permintaan tidak valid.",
    };
  }

  const record = body as Record<string, unknown>;
  const rawStatus = record.statusBaru;
  const rawCatatan = record.catatan;

  if (!isValidStatusLaporan(rawStatus)) {
    return {
      ok: false,
      status: 400,
      message: "Status laporan yang dipilih tidak valid.",
    };
  }

  if (rawStatus === currentStatus) {
    return {
      ok: false,
      status: 400,
      message: "Pilih status baru yang berbeda dari status laporan saat ini.",
    };
  }

  if (rawCatatan !== undefined && rawCatatan !== null && typeof rawCatatan !== "string") {
    return {
      ok: false,
      status: 400,
      message: "Format catatan tindak lanjut tidak valid.",
    };
  }

  const trimmedCatatan = typeof rawCatatan === "string" ? rawCatatan.trim() : "";
  if (trimmedCatatan.length > MAX_CATATAN_LENGTH) {
    return {
      ok: false,
      status: 400,
      message: `Catatan tindak lanjut maksimal ${MAX_CATATAN_LENGTH} karakter.`,
    };
  }

  return {
    ok: true,
    statusBaru: rawStatus,
    catatan: trimmedCatatan.length > 0 ? trimmedCatatan : null,
  };
}

export function maskPelaporByPrivacy(
  isAnonim: boolean,
  pelapor: {
    nama: string;
    jenisPengguna: JenisPenggunaValue;
    nimNip: string;
    email: string;
    noHp: string;
  }
): PelaporDetailDTO {
  if (isAnonim) {
    return {
      isAnonim: true,
      nama: "Pelapor Anonim",
      jenisPengguna: null,
      nimNip: null,
      email: null,
      noHp: null,
    };
  }

  return {
    isAnonim: false,
    nama: pelapor.nama,
    jenisPengguna: pelapor.jenisPengguna,
    nimNip: pelapor.nimNip,
    email: pelapor.email,
    noHp: pelapor.noHp,
  };
}

export function summarizePihakTerlibat(
  pihakTerlibat: ReadonlyArray<{ peran: PeranPihakValue }>
): string {
  if (!pihakTerlibat.length) {
    return "Tidak ada pihak terlibat yang dicatat";
  }

  const counts = new Map<PeranPihakValue, number>();
  for (const item of pihakTerlibat) {
    counts.set(item.peran, (counts.get(item.peran) ?? 0) + 1);
  }

  const order: PeranPihakValue[] = ["PELAKU", "KORBAN", "SAKSI", "LAINNYA"];
  const parts: string[] = [];
  for (const peran of order) {
    const count = counts.get(peran);
    if (count) {
      parts.push(`${count} ${PERAN_CONFIG[peran].label.toLowerCase()}`);
    }
  }

  return parts.join(", ");
}

export function formatDateTimeWIB(dt: string | Date): string {
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(new Date(dt)) + " WIB"
  );
}

export function formatDateShort(dt: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(dt));
}

export function resolveSatgasInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return "SP";
  return cleaned
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

export function getStatusLabel(status: string): string {
  return isValidStatusLaporan(status) ? STATUS_CONFIG[status].label : status;
}
