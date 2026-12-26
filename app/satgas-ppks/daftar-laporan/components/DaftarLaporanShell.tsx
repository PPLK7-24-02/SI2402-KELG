"use client";

import Link from "next/link";
import { useState, useMemo } from "react";
import type { LaporanRow, OpsiFilter, SatgasInfo } from "./types";
import SatgasFrame from "../../components/SatgasFrame";
import FilterPencarianKasus from "./FilterPencarianKasus";
import {
  KRITERIA_KOSONG,
  LABEL_KEPUTUSAN,
  adaFilterAktif,
  saringLaporan,
  type KriteriaFilter,
} from "./filter-kasus";
import {
  ShieldCheck,
  FileText,
  ClipboardCheck,
  AlertTriangle,
  Clock,
  CheckCircle,
  XCircle,
  ArrowRight,
} from "./icons";

interface Props {
  laporan: LaporanRow[];
  satgas: SatgasInfo;
  gagalMemuat?: boolean;
  // US-16: pilihan dropdown filter
  opsiKategori?: OpsiFilter[];
  opsiLokasi?: OpsiFilter[];
}

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; bg: string; dot: string; icon: React.ReactNode }
> = {
  DITERIMA: {
    label: "Diterima",
    color: "text-[#2563eb]",
    bg: "bg-[#eff6ff] border-[#bfdbfe]",
    dot: "bg-[#2563eb]",
    icon: <Clock size={13} />,
  },
  DIVERIFIKASI: {
    label: "Diverifikasi",
    color: "text-[#7c3aed]",
    bg: "bg-[#f5f3ff] border-[#ddd6fe]",
    dot: "bg-[#7c3aed]",
    icon: <CheckCircle size={13} />,
  },
  DITANGANI: {
    label: "Ditangani",
    color: "text-[#0369a1]",
    bg: "bg-[#f0f9ff] border-[#bae6fd]",
    dot: "bg-[#0369a1]",
    icon: <ClipboardCheck size={13} />,
  },
  SELESAI: {
    label: "Selesai",
    color: "text-[#16a34a]",
    bg: "bg-[#f0fdf4] border-[#bbf7d0]",
    dot: "bg-[#16a34a]",
    icon: <CheckCircle size={13} />,
  },
  TIDAK_VALID: {
    label: "Tidak Valid",
    color: "text-[#dc2626]",
    bg: "bg-[#fef2f2] border-[#fecaca]",
    dot: "bg-[#dc2626]",
    icon: <XCircle size={13} />,
  },
};

const URGENSI_CONFIG: Record<
  string,
  { label: string; color: string; dot: string }
> = {
  RENDAH: { label: "Rendah", color: "text-[#16a34a]", dot: "bg-[#22c55e]" },
  SEDANG: { label: "Sedang", color: "text-[#d97706]", dot: "bg-[#f59e0b]" },
  TINGGI: { label: "Tinggi", color: "text-[#dc2626]", dot: "bg-[#ef4444]" },
  DARURAT: { label: "Darurat", color: "text-[#9333ea]", dot: "bg-[#a855f7]" },
};

function formatDate(dt: string | Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(dt));
}

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? {
    label: status,
    color: "text-gray-600",
    bg: "bg-gray-100 border-gray-200",
    dot: "bg-gray-500",
    icon: null,
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${cfg.color} ${cfg.bg}`}
    >
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

function UrgensiDot({ urgensi }: { urgensi: string }) {
  const cfg = URGENSI_CONFIG[urgensi] ?? {
    label: urgensi,
    color: "text-gray-500",
    dot: "bg-gray-400",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${cfg.color}`}>
      <span className={`h-2 w-2 rounded-full ${cfg.dot} animate-pulse`} />
      {cfg.label}
    </span>
  );
}

function NeedsAttentionBadge({ status }: { status: string }) {
  if (status === "DITERIMA") {
    return (
      <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-[#fff3cd] px-1.5 py-0.5 text-[10px] font-bold text-[#92400e]">
        <AlertTriangle size={9} />
        Perlu tindakan
      </span>
    );
  }
  return null;
}

export default function DaftarLaporanShell({
  laporan,
  satgas,
  gagalMemuat = false,
  opsiKategori = [],
  opsiLokasi = [],
}: Props) {
  // US-16: semua filter digabung dalam satu objek kriteria.
  const [kriteria, setKriteria] = useState<KriteriaFilter>(KRITERIA_KOSONG);
  const [currentPage, setCurrentPage] = useState(1);
  const PER_PAGE = 10;

  const filterAktif = adaFilterAktif(kriteria);
  const filtered = useMemo(() => saringLaporan(laporan, kriteria), [laporan, kriteria]);

  const ubahKriteria = (perubahan: Partial<KriteriaFilter>) => {
    setKriteria((k) => ({ ...k, ...perubahan }));
    setCurrentPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginated = filtered.slice(
    (currentPage - 1) * PER_PAGE,
    currentPage * PER_PAGE
  );

  const needsAttentionCount = laporan.filter(
    (l) => l.status === "DITERIMA"
  ).length;

  const handleReset = () => {
    setKriteria(KRITERIA_KOSONG);
    setCurrentPage(1);
  };

  return (
    <SatgasFrame
      satgas={satgas}
      jejak={[{ label: "Manajemen Laporan" }]}
      judul="Manajemen Laporan"
      indikatorNotif={needsAttentionCount}
      aksiHeader={
        needsAttentionCount > 0 && (
          <div className="hidden items-center gap-2 rounded-xl bg-[#fff3cd] px-3 py-1.5 text-xs font-semibold text-[#92400e] sm:flex">
            <AlertTriangle className="h-3.5 w-3.5" />
            {needsAttentionCount} kasus perlu tindakan
          </div>
        )
      }
    >
        <div>
          {/* Page heading */}
          <div className="mb-6">
            <h1 className="text-2xl font-black text-[#193652]">Manajemen Laporan</h1>
            <p className="mt-1 text-sm text-[#71839c]">
              Tinjau dan kelola laporan kasus yang diterima oleh Satgas PPKS.
            </p>
          </div>

          {gagalMemuat && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-3 rounded-2xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#dc2626]" />
              <p className="text-sm font-semibold text-[#991b1b]">
                Data laporan tidak dapat dimuat dari database. Coba muat ulang halaman.
              </p>
            </div>
          )}

          {/* Sensitif banner */}
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#bfdbfe] bg-[#eff6ff] px-4 py-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2563eb]" />
            <div>
              <p className="text-sm font-semibold text-[#1e40af]">
                Informasi laporan bersifat sensitif
              </p>
              <p className="mt-0.5 text-xs text-[#3b82f6]">
                Identitas pelapor ditampilkan sesuai hak akses petugas dan pilihan privasi pelapor.
              </p>
            </div>
          </div>

          {/* Stats strip */}
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Total Laporan", value: laporan.length, color: "text-[#193652]", bg: "bg-white" },
              {
                label: "Perlu Tindakan",
                value: needsAttentionCount,
                color: "text-[#dc2626]",
                bg: "bg-[#fef2f2] border-[#fecaca]",
              },
              {
                label: "Sedang Ditangani",
                value: laporan.filter((l) =>
                  ["DIVERIFIKASI", "DITANGANI"].includes(l.status)
                ).length,
                color: "text-[#0369a1]",
                bg: "bg-[#f0f9ff] border-[#bae6fd]",
              },
              {
                label: "Selesai",
                value: laporan.filter((l) => l.status === "SELESAI").length,
                color: "text-[#16a34a]",
                bg: "bg-[#f0fdf4] border-[#bbf7d0]",
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className={`rounded-2xl border px-4 py-4 ${stat.bg}`}
              >
                <p className={`text-2xl font-black ${stat.color}`}>{stat.value}</p>
                <p className="mt-1 text-xs text-[#71839c]">{stat.label}</p>
              </div>
            ))}
          </div>

          {/* Filter & search (US-16) */}
          <FilterPencarianKasus
            kriteria={kriteria}
            onUbah={ubahKriteria}
            onReset={handleReset}
            opsiKategori={opsiKategori}
            opsiLokasi={opsiLokasi}
            opsiStatus={Object.entries(STATUS_CONFIG).map(([value, v]) => ({ value, label: v.label }))}
            opsiUrgensi={Object.entries(URGENSI_CONFIG).map(([value, v]) => ({ value, label: v.label }))}
          />

          {/* Daftar laporan header */}
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#193652]">Daftar laporan</h2>
              <p className="text-xs text-[#71839c]">
                {filtered.length} laporan ditemukan
                {filterAktif && (
                  <span className="ml-1 text-[#107b73]">(difilter)</span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-1.5 rounded-full border border-[#e5edf2] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#71839c]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#107b73]" />
              Akses terbatas Satgas PPKS
            </div>
          </div>

          {/* Table */}
          <div className="overflow-hidden rounded-2xl border border-[#e5edf2] bg-white shadow-sm">
            {paginated.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-20 text-[#a0afbd]">
                <FileText className="h-12 w-12 opacity-30" />
                <p className="text-sm font-medium">Tidak ada laporan ditemukan</p>
                {filterAktif && (
                  <button
                    onClick={handleReset}
                    className="mt-1 text-xs font-semibold text-[#107b73] hover:underline"
                  >
                    Reset filter
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-250 border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#e5edf2] bg-[#f8fafc]">
                      {[
                        "NOMOR KASUS",
                        "KATEGORI KASUS",
                        "TANGGAL LAPORAN",
                        "LOKASI KEJADIAN",
                        "PELAPOR / IDENTITAS",
                        "TINGKAT URGENSI",
                        "STATUS",
                        "HASIL PENANGANAN",
                        "AKSI",
                      ].map((h) => (
                        <th
                          key={h}
                          className="px-4 py-3.5 text-left text-[10px] font-extrabold tracking-[0.08em] text-[#8fa3b8]"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0f4f8]">
                    {paginated.map((row) => (
                      <tr
                        key={row.idLaporan}
                        className={`group transition-colors hover:bg-[#f8fafc] ${
                          row.status === "DITERIMA"
                            ? "bg-[#fffdf8]"
                            : ""
                        }`}
                      >
                        {/* Nomor Kasus */}
                        <td className="px-4 py-3.5">
                          <span className="font-bold text-[#107b73]">
                            #{row.nomorKasus}
                          </span>
                          <NeedsAttentionBadge status={row.status} />
                        </td>

                        {/* Kategori */}
                        <td className="px-4 py-3.5">
                          <span className="font-medium text-[#193652]">
                            {row.kategori.nama}
                          </span>
                        </td>

                        {/* Tanggal */}
                        <td className="px-4 py-3.5 text-[#60748b]">
                          {formatDate(row.waktuKejadian)}
                        </td>

                        {/* Lokasi */}
                        <td className="px-4 py-3.5">
                          <span className="font-medium text-[#193652]">
                            {row.lokasi.namaGedung}
                          </span>
                          {row.lokasi.area && (
                            <p className="text-[11px] text-[#a0afbd]">
                              {row.lokasi.area}
                            </p>
                          )}
                        </td>

                        {/* Pelapor */}
                        <td className="px-4 py-3.5">
                          {row.isAnonim ? (
                            <span className="text-[#a0afbd] italic text-xs">
                              Pelapor anonim
                            </span>
                          ) : (
                            <>
                              <span className="font-semibold text-[#193652]">
                                {row.pelapor.nama}
                              </span>
                              {row.pelapor.jenisPengguna && (
                                <p className="text-[11px] text-[#a0afbd]">
                                  {row.pelapor.jenisPengguna.charAt(0) +
                                    row.pelapor.jenisPengguna.slice(1).toLowerCase()}
                                </p>
                              )}
                            </>
                          )}
                        </td>

                        {/* Urgensi */}
                        <td className="px-4 py-3.5">
                          <UrgensiDot urgensi={row.tingkatUrgensi} />
                        </td>

                        {/* Status */}
                        <td className="px-4 py-3.5">
                          <StatusBadge status={row.status} />
                        </td>

                        {/* Hasil penanganan (US-16) */}
                        <td className="max-w-50 px-4 py-3.5">
                          {row.hasilTerakhir ? (
                            <>
                              <span className="line-clamp-2 text-[13px] font-medium text-[#193652]">
                                {row.hasilTerakhir.tindakLanjut}
                              </span>
                              <p className="text-[11px] text-[#a0afbd]">
                                {LABEL_KEPUTUSAN[row.hasilTerakhir.keputusan] ?? row.hasilTerakhir.keputusan}
                              </p>
                            </>
                          ) : (
                            <span className="text-xs italic text-[#a0afbd]">Belum tersedia</span>
                          )}
                        </td>

                        {/* Aksi */}
                        <td className="px-4 py-3.5">
                          <Link
                            href={`/satgas-ppks/daftar-laporan/${row.idLaporan}`}
                            id={`btn-lihat-detail-${row.idLaporan}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce6ec] bg-white px-3 py-1.5 text-xs font-bold text-[#107b73] transition hover:border-[#107b73] hover:bg-[#f0faf8] hover:shadow-sm"
                          >
                            Lihat Detail
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#f0f4f8] px-5 py-3.5">
                <p className="text-xs text-[#71839c]">
                  Menampilkan {(currentPage - 1) * PER_PAGE + 1}–
                  {Math.min(currentPage * PER_PAGE, filtered.length)} dari{" "}
                  {filtered.length} laporan
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    id="btn-prev-page"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => p - 1)}
                    className="rounded-lg border border-[#dce6ec] px-3 py-1.5 text-xs font-semibold text-[#60748b] transition hover:border-[#107b73] hover:text-[#107b73] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    ← Sebelumnya
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(
                      (p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1
                    )
                    .reduce<(number | "...")[]>((acc, p, idx, arr) => {
                      if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push("...");
                      acc.push(p);
                      return acc;
                    }, [])
                    .map((p, i) =>
                      p === "..." ? (
                        <span key={`ellipsis-${i}`} className="px-1 text-[#a0afbd]">
                          …
                        </span>
                      ) : (
                        <button
                          key={p}
                          id={`btn-page-${p}`}
                          onClick={() => setCurrentPage(p as number)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                            currentPage === p
                              ? "bg-[#107b73] text-white"
                              : "border border-[#dce6ec] text-[#60748b] hover:border-[#107b73] hover:text-[#107b73]"
                          }`}
                        >
                          {p}
                        </button>
                      )
                    )}
                  <button
                    id="btn-next-page"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => p + 1)}
                    className="rounded-lg border border-[#dce6ec] px-3 py-1.5 text-xs font-semibold text-[#60748b] transition hover:border-[#107b73] hover:text-[#107b73] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Berikutnya →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
    </SatgasFrame>
  );
}
