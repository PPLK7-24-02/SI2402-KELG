// Fungsi perhitungan US-15 Statistik Kasus.
// Dipisah dari route.ts agar murni (tanpa database) dan mudah diuji.
// Semua batas tanggal dihitung dalam zona WIB (UTC+7).

export type SatuanTren = "bulan" | "semester" | "tahun";

export type StatusLaporan =
  | "DITERIMA"
  | "DIVERIFIKASI"
  | "DITANGANI"
  | "SELESAI"
  | "TIDAK_VALID";

export const HARI_MS = 86_400_000;
const WIB_MS = 7 * 60 * 60 * 1000;
export const MAKS_RENTANG_HARI = 366 * 5;

const NAMA_BULAN = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

/** Rentang waktu: awal (inklusif) dan akhir (eksklusif), keduanya instan UTC. */
export type Rentang = { awal: Date; akhirEksklusif: Date };

/**
 * Mengubah "YYYY-MM-DD" menjadi pukul 00:00 WIB pada tanggal itu.
 * Mengembalikan null bila format salah atau tanggal tidak ada (misal 30 Feb).
 */
export function parseTanggalWib(nilai: string | null): Date | null {
  if (!nilai || !/^\d{4}-\d{2}-\d{2}$/.test(nilai)) return null;
  const [tahun, bulan, hari] = nilai.split("-").map(Number);
  const utc = new Date(Date.UTC(tahun, bulan - 1, hari));
  if (utc.getUTCMonth() !== bulan - 1 || utc.getUTCDate() !== hari) return null;
  return new Date(utc.getTime() - WIB_MS);
}

/** Rentang dari tanggal "dari" s/d "sampai" (inklusif) dalam WIB, atau null bila tidak valid. */
export function buatRentang(dari: string | null, sampai: string | null): Rentang | null {
  const awal = parseTanggalWib(dari);
  const akhir = parseTanggalWib(sampai);
  if (!awal || !akhir || awal > akhir) return null;
  return { awal, akhirEksklusif: new Date(akhir.getTime() + HARI_MS) };
}

export function panjangHari(rentang: Rentang) {
  return Math.round((rentang.akhirEksklusif.getTime() - rentang.awal.getTime()) / HARI_MS);
}

/** Tanggal kalender WIB dari sebuah instan: { tahun, bulan (1-12) }. */
function kalenderWib(instan: Date) {
  const geser = new Date(instan.getTime() + WIB_MS);
  return { tahun: geser.getUTCFullYear(), bulan: geser.getUTCMonth() + 1 };
}

/** Semester akademik: Ganjil = Agu–Jan, Genap = Feb–Jul. */
function semesterAkademik(tahun: number, bulan: number) {
  if (bulan >= 8) return { tahunAwal: tahun, jenis: "ganjil" as const };
  if (bulan === 1) return { tahunAwal: tahun - 1, jenis: "ganjil" as const };
  return { tahunAwal: tahun - 1, jenis: "genap" as const };
}

/** Kunci kelompok tren untuk satu bulan kalender. */
function kunciKelompok(tahun: number, bulan: number, satuan: SatuanTren) {
  if (satuan === "tahun") return `${tahun}`;
  if (satuan === "semester") {
    const s = semesterAkademik(tahun, bulan);
    return `${s.tahunAwal}-${s.jenis}`;
  }
  return `${tahun}-${String(bulan).padStart(2, "0")}`;
}

function labelKelompok(kunci: string, satuan: SatuanTren, beberapaTahun: boolean) {
  if (satuan === "tahun") return kunci;
  if (satuan === "semester") {
    const [tahunAwal, jenis] = kunci.split("-");
    const awal = Number(tahunAwal);
    return `${jenis === "ganjil" ? "Ganjil" : "Genap"} ${awal}/${String(awal + 1).slice(-2)}`;
  }
  const [tahun, bulan] = kunci.split("-").map(Number);
  return beberapaTahun ? `${NAMA_BULAN[bulan - 1]} ${tahun}` : NAMA_BULAN[bulan - 1];
}

export type TitikTren = { kunci: string; label: string; jumlah: number };

/**
 * Mengelompokkan tanggal laporan per bulan / semester / tahun di dalam rentang.
 * Setiap kelompok dalam rentang tetap muncul (jumlah 0 bila kosong), berurutan.
 */
export function buatTren(daftarTanggal: Date[], rentang: Rentang, satuan: SatuanTren): TitikTren[] {
  const mulai = kalenderWib(rentang.awal);
  const selesai = kalenderWib(new Date(rentang.akhirEksklusif.getTime() - 1));
  const beberapaTahun = mulai.tahun !== selesai.tahun;

  const urutan: string[] = [];
  let tahun = mulai.tahun;
  let bulan = mulai.bulan;
  while (tahun < selesai.tahun || (tahun === selesai.tahun && bulan <= selesai.bulan)) {
    const kunci = kunciKelompok(tahun, bulan, satuan);
    if (urutan[urutan.length - 1] !== kunci) urutan.push(kunci);
    bulan += 1;
    if (bulan > 12) {
      bulan = 1;
      tahun += 1;
    }
  }

  const hitungan = new Map<string, number>();
  for (const tanggal of daftarTanggal) {
    const k = kalenderWib(tanggal);
    const kunci = kunciKelompok(k.tahun, k.bulan, satuan);
    hitungan.set(kunci, (hitungan.get(kunci) ?? 0) + 1);
  }

  return urutan.map((kunci) => ({
    kunci,
    label: labelKelompok(kunci, satuan, beberapaTahun),
    jumlah: hitungan.get(kunci) ?? 0,
  }));
}

export type RekapTahapan = {
  diterima: number;
  diverifikasi: number;
  ditangani: number;
  selesai: number;
  tidakValid: number;
};

/**
 * Rekap tahapan penanganan berbentuk corong: kasus yang sudah sampai tahap
 * lanjut ikut dihitung di tahap sebelumnya. Kasus TIDAK_VALID hanya dihitung
 * di "diterima" karena penanganannya berhenti.
 */
export function rekapTahapan(daftarStatus: string[]): RekapTahapan {
  const rekap: RekapTahapan = { diterima: 0, diverifikasi: 0, ditangani: 0, selesai: 0, tidakValid: 0 };
  for (const status of daftarStatus) {
    rekap.diterima += 1;
    if (status === "TIDAK_VALID") rekap.tidakValid += 1;
    if (status === "DIVERIFIKASI" || status === "DITANGANI" || status === "SELESAI") rekap.diverifikasi += 1;
    if (status === "DITANGANI" || status === "SELESAI") rekap.ditangani += 1;
    if (status === "SELESAI") rekap.selesai += 1;
  }
  return rekap;
}

export const URUTAN_STATUS: StatusLaporan[] = [
  "DITERIMA",
  "DIVERIFIKASI",
  "DITANGANI",
  "SELESAI",
  "TIDAK_VALID",
];

export type JumlahPerStatus = Record<StatusLaporan, number>;

/** Jumlah kasus per status SAAT INI (tidak kumulatif). Totalnya sama dengan jumlah kasus. */
export function hitungPerStatus(daftarStatus: string[]): JumlahPerStatus {
  const hasil: JumlahPerStatus = { DITERIMA: 0, DIVERIFIKASI: 0, DITANGANI: 0, SELESAI: 0, TIDAK_VALID: 0 };
  for (const status of daftarStatus) {
    if (status in hasil) hasil[status as StatusLaporan] += 1;
  }
  return hasil;
}

export type HasilPerbandingan = {
  jumlahPertama: number;
  jumlahKedua: number;
  /** jumlahKedua - jumlahPertama */
  selisih: number;
  /** Persentase perubahan dari periode pertama ke kedua; null bila periode pertama 0. */
  persenPerubahan: number | null;
};

export function bandingkanPeriode(jumlahPertama: number, jumlahKedua: number): HasilPerbandingan {
  const selisih = jumlahKedua - jumlahPertama;
  return {
    jumlahPertama,
    jumlahKedua,
    selisih,
    persenPerubahan:
      jumlahPertama === 0 ? null : Math.round((selisih / jumlahPertama) * 1000) / 10,
  };
}
