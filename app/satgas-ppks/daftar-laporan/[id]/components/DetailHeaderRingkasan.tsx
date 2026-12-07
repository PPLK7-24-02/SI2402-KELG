import Link from "next/link";
import type { DetailKasusDTO, StatusLaporanValue } from "./types";
import { formatDateTimeWIB } from "../constants";
import { ChevronLeft, ShieldCheck } from "./icons";
import { StatusBadge, UrgensiDot } from "./StatusBadge";

interface DetailHeaderRingkasanProps {
  kasus: DetailKasusDTO;
  currentStatus: StatusLaporanValue;
}

export default function DetailHeaderRingkasan({
  kasus,
  currentStatus,
}: DetailHeaderRingkasanProps) {
  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/satgas-ppks/daftar-laporan"
          id="link-kembali-daftar-laporan"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#107b73] transition hover:text-[#0c5f59] hover:underline"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Kembali ke Manajemen Laporan
        </Link>

        <div className="mt-2.5 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-black tracking-tight text-[#193652]">
            Detail Kasus #{kasus.nomorKasus}
          </h1>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
              kasus.jenis === "EMERGENCY"
                ? "border-[#fecaca] bg-[#fef2f2] text-[#dc2626]"
                : "border-[#e2e8f0] bg-[#f8fafc] text-[#475569]"
            }`}
          >
            {kasus.jenis === "EMERGENCY" ? "Laporan Darurat" : "Laporan Reguler"}
          </span>
        </div>
        <p className="mt-1 text-sm text-[#71839c]">
          Tinjau informasi laporan secara lengkap dan kelola status penanganan kasus.
        </p>
      </div>

      {/* Sensitive data notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#bfdbfe] bg-[#eff6ff] px-4 py-3.5">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2563eb]" />
        <div>
          <p className="text-xs font-bold text-[#1e40af]">
            Informasi kasus bersifat sensitif dan terbatas
          </p>
          <p className="mt-0.5 text-xs text-[#3b82f6]">
            Gunakan informasi hanya untuk proses penanganan sesuai kewenangan Satgas PPKS.
          </p>
        </div>
      </div>

      {/* Ringkasan Kasus */}
      <section
        aria-label="Ringkasan Kasus"
        className="rounded-2xl border border-[#e5edf2] bg-white p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f0f4f8] pb-4">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#8fa3b8]">
              RINGKASAN KASUS
            </p>
            <p className="mt-0.5 text-base font-extrabold text-[#193652]">
              #{kasus.nomorKasus}
            </p>
          </div>
          <StatusBadge status={currentStatus} />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <p className="text-[11px] font-medium text-[#71839c]">Kategori kasus</p>
            <p className="mt-1 text-sm font-bold text-[#193652]">{kasus.kategori.nama}</p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-[#71839c]">Tanggal dan waktu laporan</p>
            <p className="mt-1 text-sm font-bold text-[#193652]">
              {formatDateTimeWIB(kasus.createdAt)}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-[#71839c]">Lokasi kejadian</p>
            <p className="mt-1 text-sm font-bold text-[#193652]">
              {kasus.lokasi.namaGedung}
              {kasus.lokasi.area ? ` · ${kasus.lokasi.area}` : ""}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-[#71839c]">Tingkat urgensi</p>
            <div className="mt-1">
              <UrgensiDot urgensi={kasus.tingkatUrgensi} />
            </div>
          </div>

          <div>
            <p className="text-[11px] font-medium text-[#71839c]">Status pemrosesan saat ini</p>
            <div className="mt-1">
              <StatusBadge status={currentStatus} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
