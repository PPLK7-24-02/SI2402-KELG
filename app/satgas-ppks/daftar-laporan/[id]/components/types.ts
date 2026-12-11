export type StatusLaporanValue =
  | "DITERIMA"
  | "DIVERIFIKASI"
  | "DITANGANI"
  | "SELESAI"
  | "TIDAK_VALID";

export type TingkatUrgensiValue = "RENDAH" | "SEDANG" | "TINGGI" | "DARURAT";

export type JenisLaporanValue = "REGULER" | "EMERGENCY";

export type PeranPihakValue = "KORBAN" | "PELAKU" | "SAKSI" | "LAINNYA";

export type JenisPenggunaValue = "MAHASISWA" | "STAFF" | "DOSEN";

export interface PihakTerlibatDTO {
  idPihak: string;
  nama: string;
  peran: PeranPihakValue;
  keterangan: string | null;
}

export interface BuktiLaporanDTO {
  idBukti: string;
  namaFile: string;
  tipeFile: string;
  uploadAt: string;
}

export interface BuktiCCTVDTO {
  idBuktiCCTV: string;
  tanggalRekaman: string;
  timestampMulai: string;
  timestampAkhir: string;
  catatan: string | null;
  kodeKamera: string;
  posisi: string;
  videoTersedia: boolean;
  videoUrl: string | null;
}

export interface PelaporDetailDTO {
  isAnonim: boolean;
  nama: string;
  jenisPengguna: JenisPenggunaValue | null;
  nimNip: string | null;
  email: string | null;
  noHp: string | null;
}

export interface RiwayatStatusDTO {
  idRiwayat: string;
  jenisAktivitas: string;
  statusLama: StatusLaporanValue | null;
  statusBaru: StatusLaporanValue | null;
  catatan: string | null;
  createdAt: string;
  satgasId: string;
  satgasNama: string;
}

export interface DetailKasusDTO {
  idLaporan: string;
  nomorKasus: string;
  jenis: JenisLaporanValue;
  kronologi: string;
  keteranganTambahan: string | null;
  waktuKejadian: string;
  detailLokasi: string;
  isAnonim: boolean;
  tingkatUrgensi: TingkatUrgensiValue;
  status: StatusLaporanValue;
  createdAt: string;
  updatedAt: string;
  kategori: {
    idKategori: string;
    nama: string;
    deskripsi: string;
  };
  lokasi: {
    idLokasi: string;
    namaGedung: string;
    area: string;
  };
  pelapor: PelaporDetailDTO;
  pihakTerlibat: PihakTerlibatDTO[];
  buktiLaporan: BuktiLaporanDTO[];
  buktiCCTV: BuktiCCTVDTO[];
  riwayatStatus: RiwayatStatusDTO[];
}

export interface SatgasActorInfo {
  idSatgasPPKS: string;
  name: string;
  email: string;
  initials: string;
}
