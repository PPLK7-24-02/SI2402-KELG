import type { LaporanRow } from "../components/types";

/**
 * Fixture data untuk pengujian White Box US-03: Manajemen Laporan (Satgas PPKS).
 * Dibuat independen agar tidak mencemari atau bergantung pada database nyata.
 */

export const mockLaporanList: LaporanRow[] = [
  {
    idLaporan: "wb-001",
    nomorKasus: "EMG-2026-001",
    jenis: "EMERGENCY",
    waktuKejadian: "2026-11-01T08:00:00.000Z",
    tingkatUrgensi: "DARURAT",
    status: "DITERIMA",
    isAnonim: false,
    createdAt: "2026-11-01T08:15:00.000Z",
    kategori: { nama: "Kekerasan Seksual Fisik" },
    lokasi: { namaGedung: "Gedung Cacuk Gunawan", area: "Lantai 1 Koridor" },
    pelapor: { nama: "Mahasiswi A", jenisPengguna: "MAHASISWA" },
  },
  {
    idLaporan: "wb-002",
    nomorKasus: "REG-2026-002",
    jenis: "REGULER",
    waktuKejadian: "2026-11-02T10:30:00.000Z",
    tingkatUrgensi: "SEDANG",
    status: "DIVERIFIKASI",
    isAnonim: true,
    createdAt: "2026-11-02T11:00:00.000Z",
    kategori: { nama: "Pelecehan Verbal / Catcalling" },
    lokasi: { namaGedung: "Kantin Terbuka", area: "Gazebo 3" },
    pelapor: { nama: "Anonim", jenisPengguna: null },
  },
  {
    idLaporan: "wb-003",
    nomorKasus: "REG-2026-003",
    jenis: "REGULER",
    waktuKejadian: "2026-11-03T14:00:00.000Z",
    tingkatUrgensi: "TINGGI",
    status: "DITANGANI",
    isAnonim: false,
    createdAt: "2026-11-03T15:00:00.000Z",
    kategori: { nama: "Kekerasan Berbasis Elektronik (KSBE)" },
    lokasi: { namaGedung: "Gedung Deli", area: "Ruang Kelas 204" },
    pelapor: { nama: "Staf B", jenisPengguna: "STAFF" },
  },
  {
    idLaporan: "wb-004",
    nomorKasus: "REG-2026-004",
    jenis: "REGULER",
    waktuKejadian: "2026-11-04T09:00:00.000Z",
    tingkatUrgensi: "RENDAH",
    status: "SELESAI",
    isAnonim: false,
    createdAt: "2026-11-04T10:00:00.000Z",
    kategori: { nama: "Pelecehan Verbal / Catcalling" },
    lokasi: { namaGedung: "Telkom University Open Library", area: "Lantai 1" },
    pelapor: { nama: "Dosen C", jenisPengguna: "DOSEN" },
  },
  {
    idLaporan: "wb-005",
    nomorKasus: "REG-2026-005",
    jenis: "REGULER",
    waktuKejadian: "2026-11-05T13:00:00.000Z",
    tingkatUrgensi: "RENDAH",
    status: "TIDAK_VALID",
    isAnonim: true,
    createdAt: "2026-11-05T13:30:00.000Z",
    kategori: { nama: "Laporan Non-PPKS" },
    lokasi: { namaGedung: "Gedung GSG", area: "Lapangan Tenis" },
    pelapor: { nama: "Anonim", jenisPengguna: null },
  },
];

export const mockSessionSatgas = {
  user: {
    id: "satgas-101",
    name: "Fathya Satgas PPKS",
    email: "fathya.satgas@telkomuniversity.ac.id",
    role: "SATGAS",
  },
};

export const mockSessionPelapor = {
  user: {
    id: "pelapor-202",
    name: "User Pelapor",
    email: "pelapor@student.telkomuniversity.ac.id",
    role: "PELAPOR",
  },
};

