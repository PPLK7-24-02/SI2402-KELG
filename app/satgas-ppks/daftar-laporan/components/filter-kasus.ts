// US-16: logika pencarian & filter gabungan untuk halaman Manajemen Laporan.
// Dipisah dari DaftarLaporanShell agar murni dan mudah diuji (whitebox).

import type { LaporanRow } from "./types";

export type FilterHasil =
  | "SEMUA"
  | "TERBUKTI"
  | "TIDAK_TERBUKTI"
  | "TIDAK_VALID"
  | "LAINNYA"
  | "BELUM_ADA";

export type KriteriaFilter = {
  /** Nomor kasus (Case ID) atau kata kunci. */
  kataKunci: string;
  kategoriId: string; // "SEMUA" atau id kategori
  lokasiId: string; // "SEMUA" atau id lokasi
  status: string; // "SEMUA" atau StatusLaporan
  urgensi: string; // "SEMUA" atau TingkatUrgensi
  hasil: FilterHasil;
  /** Tanggal laporan dibuat (WIB), format YYYY-MM-DD; "" = tanpa batas. */
  dari: string;
  sampai: string;
};

export const KRITERIA_KOSONG: KriteriaFilter = {
  kataKunci: "",
  kategoriId: "SEMUA",
  lokasiId: "SEMUA",
  status: "SEMUA",
  urgensi: "SEMUA",
  hasil: "SEMUA",
  dari: "",
  sampai: "",
};

export const OPSI_HASIL: { value: FilterHasil; label: string }[] = [
  { value: "SEMUA", label: "Semua Hasil" },
  { value: "TERBUKTI", label: "Terbukti" },
  { value: "TIDAK_TERBUKTI", label: "Tidak terbukti" },
  { value: "TIDAK_VALID", label: "Tidak valid" },
  { value: "LAINNYA", label: "Lainnya" },
  { value: "BELUM_ADA", label: "Belum ada hasil" },
];

export const LABEL_KEPUTUSAN: Record<string, string> = {
  TERBUKTI: "Terbukti",
  TIDAK_TERBUKTI: "Tidak terbukti",
  TIDAK_VALID: "Tidak valid",
  LAINNYA: "Lainnya",
};

/** True bila ada minimal satu filter yang tidak bernilai bawaan. */
export function adaFilterAktif(k: KriteriaFilter) {
  return (
    k.kataKunci.trim() !== "" ||
    k.kategoriId !== "SEMUA" ||
    k.lokasiId !== "SEMUA" ||
    k.status !== "SEMUA" ||
    k.urgensi !== "SEMUA" ||
    k.hasil !== "SEMUA" ||
    k.dari !== "" ||
    k.sampai !== ""
  );
}

/** Tanggal kalender WIB (YYYY-MM-DD) dari waktu laporan dibuat. */
export function tanggalWib(waktu: Date | string) {
  return new Date(new Date(waktu).getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** True bila satu laporan memenuhi SEMUA kriteria (filter gabungan). */
export function cocokKriteria(l: LaporanRow, k: KriteriaFilter) {
  const q = k.kataKunci.trim().toLowerCase();
  if (q) {
    const teks = [
      l.nomorKasus,
      l.kategori.nama,
      l.lokasi.namaGedung,
      l.lokasi.area,
      l.hasilTerakhir?.tindakLanjut ?? "",
    ]
      .join(" ")
      .toLowerCase();
    if (!teks.includes(q)) return false;
  }

  if (k.kategoriId !== "SEMUA" && l.kategoriId !== k.kategoriId) return false;
  if (k.lokasiId !== "SEMUA" && l.lokasiId !== k.lokasiId) return false;
  if (k.status !== "SEMUA" && l.status !== k.status) return false;
  if (k.urgensi !== "SEMUA" && l.tingkatUrgensi !== k.urgensi) return false;

  if (k.hasil === "BELUM_ADA" && l.hasilTerakhir) return false;
  if (k.hasil !== "SEMUA" && k.hasil !== "BELUM_ADA" && l.hasilTerakhir?.keputusan !== k.hasil) {
    return false;
  }

  if (k.dari || k.sampai) {
    const tanggal = tanggalWib(l.createdAt);
    if (k.dari && tanggal < k.dari) return false;
    if (k.sampai && tanggal > k.sampai) return false;
  }

  return true;
}

export function saringLaporan(daftar: LaporanRow[], k: KriteriaFilter) {
  return daftar.filter((l) => cocokKriteria(l, k));
}
