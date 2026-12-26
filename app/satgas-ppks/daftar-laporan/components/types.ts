export interface LaporanRow {
  idLaporan: string;
  nomorKasus: string;
  jenis: "REGULER" | "EMERGENCY";
  waktuKejadian: Date | string;
  tingkatUrgensi: "RENDAH" | "SEDANG" | "TINGGI" | "DARURAT";
  status:
    | "DITERIMA"
    | "DIVERIFIKASI"
    | "DITANGANI"
    | "SELESAI"
    | "TIDAK_VALID";
  isAnonim: boolean;
  createdAt: Date | string;
  kategori: { nama: string };
  lokasi: { namaGedung: string; area: string };
  pelapor: { nama: string; jenisPengguna: "MAHASISWA" | "STAFF" | "DOSEN" | null };
  // --- Tambahan US-16 (opsional agar data lama/fixture tetap valid) ---
  kategoriId?: string;
  lokasiId?: string;
  /** Hasil pemeriksaan terbaru (US-05); null bila belum ada. */
  hasilTerakhir?: { keputusan: string; tindakLanjut: string } | null;
}

/** US-16: pilihan dropdown filter kategori & lokasi. */
export interface OpsiFilter {
  value: string;
  label: string;
}

export interface SatgasInfo {
  name: string;
  email: string;
  initials: string;
}
