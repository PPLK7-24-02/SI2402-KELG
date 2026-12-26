"use client";

// US-16: kartu "Cari dan filter laporan" untuk halaman Manajemen Laporan.

import type { OpsiFilter } from "./types";
import { OPSI_HASIL, adaFilterAktif, type FilterHasil, type KriteriaFilter } from "./filter-kasus";
import { RefreshCw, Search } from "./icons";

const KONTROL =
  "h-10 w-full rounded-xl border border-[#dce6ec] bg-white px-3 text-sm text-[#193652] outline-none focus:border-[#107b73] focus:ring-2 focus:ring-[#107b73]/20";

function Isian({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold text-[#34495c]">
        {label}
      </label>
      {children}
    </div>
  );
}

export default function FilterPencarianKasus({
  kriteria,
  onUbah,
  onReset,
  opsiKategori,
  opsiLokasi,
  opsiStatus,
  opsiUrgensi,
}: {
  kriteria: KriteriaFilter;
  onUbah: (perubahan: Partial<KriteriaFilter>) => void;
  onReset: () => void;
  opsiKategori: OpsiFilter[];
  opsiLokasi: OpsiFilter[];
  opsiStatus: OpsiFilter[];
  opsiUrgensi: OpsiFilter[];
}) {
  const aktif = adaFilterAktif(kriteria);
  const periodeTerbalik = Boolean(kriteria.dari && kriteria.sampai && kriteria.dari > kriteria.sampai);

  return (
    <section
      aria-labelledby="judul-filter-laporan"
      className="mb-5 rounded-2xl border border-[#e5edf2] bg-white p-5 shadow-sm"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="judul-filter-laporan" className="text-base font-bold text-[#193652]">
            Cari dan filter laporan
          </h2>
          <p className="mt-0.5 text-xs text-[#71839c]">
            Gunakan satu atau beberapa filter sekaligus untuk menampilkan hasil.
          </p>
        </div>
        <button
          id="btn-reset-filter"
          type="button"
          onClick={onReset}
          disabled={!aktif}
          className="flex h-9 items-center gap-2 rounded-xl border border-[#dce6ec] px-3 text-xs font-semibold text-[#60748b] transition hover:border-[#107b73] hover:text-[#107b73] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Atur Ulang
        </button>
      </div>

      {/* Baris 1: kata kunci, kategori, lokasi, status */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <Isian label="Nomor kasus atau kata kunci" htmlFor="input-search-laporan">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#a0afbd]" />
            <input
              id="input-search-laporan"
              type="search"
              maxLength={100}
              placeholder="Contoh: SS-2026-001, kategori, atau lokasi"
              value={kriteria.kataKunci}
              onChange={(e) => onUbah({ kataKunci: e.target.value })}
              className={`${KONTROL} pl-9 placeholder:text-[#a0afbd]`}
            />
          </div>
        </Isian>

        <Isian label="Kategori kasus" htmlFor="select-filter-kategori">
          <select
            id="select-filter-kategori"
            value={kriteria.kategoriId}
            onChange={(e) => onUbah({ kategoriId: e.target.value })}
            className={KONTROL}
          >
            <option value="SEMUA">Semua Kategori</option>
            {opsiKategori.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Isian>

        <Isian label="Lokasi kejadian" htmlFor="select-filter-lokasi">
          <select
            id="select-filter-lokasi"
            value={kriteria.lokasiId}
            onChange={(e) => onUbah({ lokasiId: e.target.value })}
            className={KONTROL}
          >
            <option value="SEMUA">Semua Lokasi</option>
            {opsiLokasi.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Isian>

        <Isian label="Status laporan" htmlFor="select-filter-status">
          <select
            id="select-filter-status"
            value={kriteria.status}
            onChange={(e) => onUbah({ status: e.target.value })}
            className={KONTROL}
          >
            <option value="SEMUA">Semua Status</option>
            {opsiStatus.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Isian>
      </div>

      {/* Baris 2: urgensi, hasil penanganan, periode */}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_2fr]">
        <Isian label="Tingkat urgensi" htmlFor="select-filter-urgensi">
          <select
            id="select-filter-urgensi"
            value={kriteria.urgensi}
            onChange={(e) => onUbah({ urgensi: e.target.value })}
            className={KONTROL}
          >
            <option value="SEMUA">Semua Urgensi</option>
            {opsiUrgensi.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Isian>

        <Isian label="Hasil penanganan" htmlFor="select-filter-hasil">
          <select
            id="select-filter-hasil"
            value={kriteria.hasil}
            onChange={(e) => onUbah({ hasil: e.target.value as FilterHasil })}
            className={KONTROL}
          >
            {OPSI_HASIL.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Isian>

        <div className="min-w-0 sm:col-span-2 lg:col-span-1">
          <span className="mb-1.5 block text-xs font-semibold text-[#34495c]">Periode tanggal laporan</span>
          <div className="flex items-center gap-2">
            <input
              id="input-filter-dari"
              type="date"
              aria-label="Tanggal awal"
              value={kriteria.dari}
              max={kriteria.sampai || undefined}
              onChange={(e) => onUbah({ dari: e.target.value })}
              className={KONTROL}
            />
            <span className="text-sm text-[#71839c]">–</span>
            <input
              id="input-filter-sampai"
              type="date"
              aria-label="Tanggal akhir"
              value={kriteria.sampai}
              min={kriteria.dari || undefined}
              onChange={(e) => onUbah({ sampai: e.target.value })}
              className={KONTROL}
            />
          </div>
          {periodeTerbalik && (
            <p className="mt-1 text-[11px] text-red-600">Tanggal awal tidak boleh setelah tanggal akhir.</p>
          )}
        </div>
      </div>
    </section>
  );
}
