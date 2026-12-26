import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import DaftarLaporanShell from "./components/DaftarLaporanShell";
import type { LaporanRow, OpsiFilter } from "./components/types";

export const metadata = {
  title: "Daftar Laporan | SAFE SPACE Satgas PPKS",
  description:
    "Halaman daftar seluruh laporan kasus yang diterima oleh Satgas PPKS Telkom University.",
};

async function getLaporan(): Promise<{ laporan: LaporanRow[]; gagalMemuat: boolean }> {
  try {
    const laporan = await prisma.laporan.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        idLaporan: true,
        nomorKasus: true,
        jenis: true,
        waktuKejadian: true,
        tingkatUrgensi: true,
        status: true,
        isAnonim: true,
        createdAt: true,
        kategori: {
          select: { nama: true },
        },
        lokasi: {
          select: { namaGedung: true, area: true },
        },
        pelapor: {
          select: { nama: true, jenisPengguna: true },
        },
        // US-16: data tambahan untuk filter kategori, lokasi, dan hasil penanganan.
        kategoriId: true,
        lokasiId: true,
        hasilPemeriksaan: {
          orderBy: { tanggalPemeriksaan: "desc" },
          take: 1,
          select: { keputusan: true, tindakLanjut: true },
        },
      },
    });

    // Nama pelapor anonim disembunyikan di server agar tidak ikut terkirim ke browser.
    const hasil = laporan.map(({ hasilPemeriksaan, ...l }) => ({
      ...(l.isAnonim ? { ...l, pelapor: { nama: "Anonim", jenisPengguna: null } } : l),
      hasilTerakhir: hasilPemeriksaan[0] ?? null,
    }));

    return { laporan: hasil as unknown as LaporanRow[], gagalMemuat: false };
  } catch (error) {
    console.error("[DAFTAR_LAPORAN] Gagal mengambil data laporan:", error);
    return { laporan: [], gagalMemuat: true };
  }
}

// US-16: pilihan dropdown filter kategori & lokasi.
async function getOpsiFilter(): Promise<{ opsiKategori: OpsiFilter[]; opsiLokasi: OpsiFilter[] }> {
  try {
    const [kategori, lokasi] = await Promise.all([
      prisma.kategoriKasus.findMany({ select: { idKategori: true, nama: true }, orderBy: { nama: "asc" } }),
      prisma.lokasi.findMany({
        select: { idLokasi: true, namaGedung: true, area: true },
        orderBy: [{ namaGedung: "asc" }, { area: "asc" }],
      }),
    ]);
    return {
      opsiKategori: kategori.map((k) => ({ value: k.idKategori, label: k.nama })),
      opsiLokasi: lokasi.map((l) => ({ value: l.idLokasi, label: `${l.namaGedung} – ${l.area}` })),
    };
  } catch (error) {
    console.error("[DAFTAR_LAPORAN] Gagal mengambil pilihan filter:", error);
    return { opsiKategori: [], opsiLokasi: [] };
  }
}

export default async function DaftarLaporanPage() {
  const session = await getServerSession(authOptions);

  // Jika di mode production dan belum login sebagai satgas, redirect ke login
  if (
    process.env.NODE_ENV === "production" &&
    (!session?.user?.id || session.user.role !== "SATGAS")
  ) {
    redirect("/login");
  }

  const [{ laporan, gagalMemuat }, { opsiKategori, opsiLokasi }] = await Promise.all([
    getLaporan(),
    getOpsiFilter(),
  ]);

  const satgas = {
    name: session?.user?.name ?? "Satgas PPKS Tel-U",
    email: session?.user?.email ?? "satgas@telkomuniversity.ac.id",
    initials: (session?.user?.name ?? "SP")
      .split(" ")
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase(),
  };

  return (
    <DaftarLaporanShell
      laporan={laporan}
      satgas={satgas}
      gagalMemuat={gagalMemuat}
      opsiKategori={opsiKategori}
      opsiLokasi={opsiLokasi}
    />
  );
}

