import type {
  DetailKasusDTO,
  RiwayatStatusDTO,
  SatgasActorInfo,
} from "../components/types";
import type { RawDetailKasusRow } from "../service";

export const mockSatgasActor: SatgasActorInfo = {
  idSatgasPPKS: "satgas-001",
  name: "Rina Santoso",
  email: "rina.santoso@telkomuniversity.ac.id",
  initials: "RS",
};

export const mockRawKasusNonAnonim: RawDetailKasusRow = {
  idLaporan: "lap-us04-001",
  nomorKasus: "SS-2025-024",
  jenis: "REGULER",
  kronologi:
    "Pada 23 Februari 2025 pukul 19.30 WIB, pelapor menyaksikan tindakan perundungan verbal di area selasar lantai dua.",
  keteranganTambahan: "Pelaku sempat mengancam agar tidak melapor.",
  waktuKejadian: new Date("2025-02-23T12:30:00.000Z"),
  detailLokasi: "Selasar Lantai 2 dekat ruang kelas B204",
  isAnonim: false,
  tingkatUrgensi: "TINGGI",
  status: "DIVERIFIKASI",
  createdAt: new Date("2025-02-24T02:32:00.000Z"),
  updatedAt: new Date("2025-02-24T04:15:00.000Z"),
  kategori: {
    idKategori: "kat-03",
    nama: "Pelecehan Verbal / Catcalling",
    deskripsi: "Komentar seksual, lelucon cabul, siulan, atau ucapan tidak pantas.",
  },
  lokasi: {
    idLokasi: "lok-01",
    namaGedung: "Gedung Tokong Nanas",
    area: "Lantai 2",
  },
  pelapor: {
    nama: "Nadia Putri",
    jenisPengguna: "MAHASISWA",
    nimNip: "1301210099",
    email: "nadia.putri@student.telkomuniversity.ac.id",
    noHp: "081299990000",
  },
  pihakTerlibat: [
    {
      idPihak: "phk-001",
      nama: "Terlapor X",
      peran: "PELAKU",
      keterangan: "Mahasiswa tingkat akhir fakultas teknik",
    },
    {
      idPihak: "phk-002",
      nama: "Saksi Y",
      peran: "SAKSI",
      keterangan: "Berada di selasar saat kejadian",
    },
  ],
  buktiLaporan: [
    {
      idBukti: "bkt-001",
      namaFile: "foto-lokasi-01.jpg",
      tipeFile: "image/jpeg",
      uploadAt: new Date("2025-02-24T02:34:00.000Z"),
    },
    {
      idBukti: "bkt-002",
      namaFile: "kronologi-kejadian.pdf",
      tipeFile: "application/pdf",
      uploadAt: new Date("2025-02-24T02:35:00.000Z"),
    },
  ],
  buktiCCTV: [
    {
      idBuktiCCTV: "cctv-bkt-001",
      tanggalRekaman: new Date("2025-02-23T00:00:00.000Z"),
      timestampMulai: new Date("2025-02-23T12:20:00.000Z"),
      timestampAkhir: new Date("2025-02-23T12:45:00.000Z"),
      fileUrl: "private://cctv/us07-demo-a1-1.mp4",
      catatan: "Rekaman lorong lantai 2",
      cctv: {
        kodeKamera: "CCTV-GKU-07",
        posisi: "Selasar Lantai 2 Sayap Barat",
      },
    },
  ],
  riwayatPenanganan: [
    {
      idRiwayat: "riw-001",
      jenisAktivitas: "Perubahan Status Laporan",
      statusLama: "DITERIMA",
      statusBaru: "DIVERIFIKASI",
      catatan: "Informasi awal dinyatakan cukup untuk dilanjutkan ke tahap penanganan.",
      createdAt: new Date("2025-02-24T04:15:00.000Z"),
      satgasId: "satgas-001",
      satgas: { nama: "Rina Santoso" },
    },
  ],
};

export const mockRawKasusAnonim: RawDetailKasusRow = {
  ...mockRawKasusNonAnonim,
  idLaporan: "lap-us04-002",
  nomorKasus: "SS-2025-025",
  isAnonim: true,
  pelapor: {
    nama: "Identitas Rahasia Pelapor",
    jenisPengguna: "MAHASISWA",
    nimNip: "1301218888",
    email: "rahasia@student.telkomuniversity.ac.id",
    noHp: "081200001111",
  },
  pihakTerlibat: [],
  buktiLaporan: [],
  buktiCCTV: [],
  riwayatPenanganan: [],
};

export const mockDetailKasusDTO: DetailKasusDTO = {
  idLaporan: "lap-us04-001",
  nomorKasus: "SS-2025-024",
  jenis: "REGULER",
  kronologi: mockRawKasusNonAnonim.kronologi,
  keteranganTambahan: mockRawKasusNonAnonim.keteranganTambahan,
  waktuKejadian: mockRawKasusNonAnonim.waktuKejadian.toISOString(),
  detailLokasi: mockRawKasusNonAnonim.detailLokasi,
  isAnonim: false,
  tingkatUrgensi: "TINGGI",
  status: "DIVERIFIKASI",
  createdAt: mockRawKasusNonAnonim.createdAt.toISOString(),
  updatedAt: mockRawKasusNonAnonim.updatedAt.toISOString(),
  kategori: mockRawKasusNonAnonim.kategori,
  lokasi: mockRawKasusNonAnonim.lokasi,
  pelapor: {
    isAnonim: false,
    nama: "Nadia Putri",
    jenisPengguna: "MAHASISWA",
    nimNip: "1301210099",
    email: "nadia.putri@student.telkomuniversity.ac.id",
    noHp: "081299990000",
  },
  pihakTerlibat: [
    {
      idPihak: "phk-001",
      nama: "Terlapor X",
      peran: "PELAKU",
      keterangan: "Mahasiswa tingkat akhir fakultas teknik",
    },
    {
      idPihak: "phk-002",
      nama: "Saksi Y",
      peran: "SAKSI",
      keterangan: "Berada di selasar saat kejadian",
    },
  ],
  buktiLaporan: [
    {
      idBukti: "bkt-001",
      namaFile: "foto-lokasi-01.jpg",
      tipeFile: "image/jpeg",
      uploadAt: "2025-02-24T02:34:00.000Z",
    },
    {
      idBukti: "bkt-002",
      namaFile: "kronologi-kejadian.pdf",
      tipeFile: "application/pdf",
      uploadAt: "2025-02-24T02:35:00.000Z",
    },
  ],
  buktiCCTV: [
    {
      idBuktiCCTV: "cctv-bkt-001",
      tanggalRekaman: "2025-02-23T00:00:00.000Z",
      timestampMulai: "2025-02-23T12:20:00.000Z",
      timestampAkhir: "2025-02-23T12:45:00.000Z",
      catatan: "Rekaman lorong lantai 2",
      kodeKamera: "CCTV-GKU-07",
      posisi: "Selasar Lantai 2 Sayap Barat",
      videoTersedia: true,
      videoUrl: "/satgas-ppks/daftar-laporan/lap-us04-001/cctv/cctv-bkt-001",
    },
  ],
  riwayatStatus: [
    {
      idRiwayat: "riw-001",
      jenisAktivitas: "Perubahan Status Laporan",
      statusLama: "DITERIMA",
      statusBaru: "DIVERIFIKASI",
      catatan: "Informasi awal dinyatakan cukup untuk dilanjutkan ke tahap penanganan.",
      createdAt: "2025-02-24T04:15:00.000Z",
      satgasId: "satgas-001",
      satgasNama: "Rina Santoso",
    } satisfies RiwayatStatusDTO,
  ],
};
