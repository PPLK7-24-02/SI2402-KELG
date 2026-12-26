import { getServerSession } from "next-auth";
import { NextResponse, type NextRequest } from "next/server";

import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  MAKS_RENTANG_HARI,
  bandingkanPeriode,
  buatRentang,
  buatTren,
  hitungPerStatus,
  panjangHari,
  rekapTahapan,
  type HasilPerbandingan,
  type JumlahPerStatus,
  type RekapTahapan,
  type Rentang,
  type SatuanTren,
  type TitikTren,
} from "./hitung";

export const runtime = "nodejs";

const SATUAN_VALID: SatuanTren[] = ["bulan", "semester", "tahun"];

export type StatistikKasusData = {
  periode: { dari: string; sampai: string };
  satuan: SatuanTren;
  total: number;
  tren: TitikTren[];
  rekap: RekapTahapan;
  /** Jumlah kasus per status saat ini (AC 3: jumlah kasus berdasarkan status). */
  perStatus: JumlahPerStatus;
  perbandingan:
    | (HasilPerbandingan & {
        pertama: { dari: string; sampai: string };
        kedua: { dari: string; sampai: string };
      })
    | null;
  diperbaruiPada: string;
};

function tolak(status: number, message: string) {
  return NextResponse.json({ success: false, message }, { status });
}

function filterRentang(rentang: Rentang) {
  return { createdAt: { gte: rentang.awal, lt: rentang.akhirEksklusif } };
}

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return tolak(401, "Silakan login terlebih dahulu.");
  }

  if (session.user.role !== "SATGAS") {
    return tolak(403, "Hanya Satgas PPKS yang dapat mengakses statistik kasus.");
  }

  const params = request.nextUrl.searchParams;

  // Periode utama (tren + rekapitulasi).
  const dari = params.get("dari");
  const sampai = params.get("sampai");
  const rentang = buatRentang(dari, sampai);
  if (!rentang) {
    return tolak(400, "Periode tidak valid. Gunakan format tanggal YYYY-MM-DD.");
  }
  if (panjangHari(rentang) > MAKS_RENTANG_HARI) {
    return tolak(400, "Rentang periode maksimal 5 tahun.");
  }

  const satuanParam = params.get("satuan") ?? "bulan";
  if (!SATUAN_VALID.includes(satuanParam as SatuanTren)) {
    return tolak(400, "Satuan tren harus bulan, semester, atau tahun.");
  }
  const satuan = satuanParam as SatuanTren;

  // Perbandingan dua periode (opsional, tetapi keempat tanggal harus lengkap).
  const p1Dari = params.get("p1Dari");
  const p1Sampai = params.get("p1Sampai");
  const p2Dari = params.get("p2Dari");
  const p2Sampai = params.get("p2Sampai");
  const adaPerbandingan = [p1Dari, p1Sampai, p2Dari, p2Sampai].some((v) => v !== null);

  const rentangPertama = adaPerbandingan ? buatRentang(p1Dari, p1Sampai) : null;
  const rentangKedua = adaPerbandingan ? buatRentang(p2Dari, p2Sampai) : null;
  if (adaPerbandingan && (!rentangPertama || !rentangKedua)) {
    return tolak(400, "Periode perbandingan tidak valid.");
  }

  try {
    const [laporan, jumlahPertama, jumlahKedua] = await Promise.all([
      prisma.laporan.findMany({
        where: filterRentang(rentang),
        select: { createdAt: true, status: true },
      }),
      rentangPertama ? prisma.laporan.count({ where: filterRentang(rentangPertama) }) : 0,
      rentangKedua ? prisma.laporan.count({ where: filterRentang(rentangKedua) }) : 0,
    ]);

    const data: StatistikKasusData = {
      periode: { dari: dari!, sampai: sampai! },
      satuan,
      total: laporan.length,
      tren: buatTren(laporan.map((l) => l.createdAt), rentang, satuan),
      rekap: rekapTahapan(laporan.map((l) => l.status)),
      perStatus: hitungPerStatus(laporan.map((l) => l.status)),
      perbandingan:
        rentangPertama && rentangKedua
          ? {
              ...bandingkanPeriode(jumlahPertama, jumlahKedua),
              pertama: { dari: p1Dari!, sampai: p1Sampai! },
              kedua: { dari: p2Dari!, sampai: p2Sampai! },
            }
          : null,
      diperbaruiPada: new Date().toISOString(),
    };

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("[STATISTIK_KASUS] Gagal mengambil data:", error);
    return tolak(500, "Terjadi kesalahan saat mengambil statistik kasus.");
  }
}
