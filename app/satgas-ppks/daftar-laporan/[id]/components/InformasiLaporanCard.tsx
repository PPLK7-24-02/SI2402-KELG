import type { DetailKasusDTO } from "./types";
import {
  formatDateTimeWIB,
  JENIS_PENGGUNA_LABEL,
  PERAN_CONFIG,
  summarizePihakTerlibat,
} from "../constants";
import { Check, Eye, UserCheck, UserLock } from "./icons";

interface InformasiLaporanCardProps {
  kasus: DetailKasusDTO;
}

export default function InformasiLaporanCard({ kasus }: InformasiLaporanCardProps) {
  const pihakSummary = summarizePihakTerlibat(kasus.pihakTerlibat);

  return (
    <section
      aria-labelledby="heading-informasi-laporan"
      className="rounded-2xl border border-[#e5edf2] bg-white p-5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="heading-informasi-laporan" className="text-base font-bold text-[#193652]">
            Informasi Laporan
          </h2>
          <p className="mt-0.5 text-xs text-[#71839c]">
            Informasi yang disampaikan pada laporan awal.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#cceae5] bg-[#f0faf8] px-3 py-1 text-[11px] font-semibold text-[#107b73]">
          <Eye className="h-3.5 w-3.5" />
          Akses terbatas
        </span>
      </div>

      {/* Kronologi kejadian */}
      <div className="mt-4 rounded-xl border border-[#e5edf2] bg-[#f8fafc] p-4">
        <p className="text-[11px] font-semibold text-[#71839c]">Kronologi kejadian</p>
        <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#193652]">
          {kasus.kronologi}
        </p>
        {kasus.keteranganTambahan && (
          <div className="mt-3 border-t border-[#e5edf2] pt-3">
            <p className="text-[11px] font-semibold text-[#71839c]">Keterangan tambahan</p>
            <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#475569]">
              {kasus.keteranganTambahan}
            </p>
          </div>
        )}
      </div>

      {/* Grid detail */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="border-b border-[#f0f4f8] pb-3.5">
          <p className="text-[11px] font-medium text-[#71839c]">Waktu kejadian</p>
          <p className="mt-1 text-sm font-bold text-[#193652]">
            {formatDateTimeWIB(kasus.waktuKejadian)}
          </p>
        </div>

        <div className="border-b border-[#f0f4f8] pb-3.5">
          <p className="text-[11px] font-medium text-[#71839c]">Lokasi kejadian</p>
          <p className="mt-1 text-sm font-bold text-[#193652]">
            {kasus.lokasi.namaGedung}
            {kasus.lokasi.area ? ` · ${kasus.lokasi.area}` : ""}
          </p>
          {kasus.detailLokasi && (
            <p className="mt-0.5 text-xs text-[#60748b]">{kasus.detailLokasi}</p>
          )}
        </div>

        <div className="border-b border-[#f0f4f8] pb-3.5">
          <p className="text-[11px] font-medium text-[#71839c]">Kategori kasus</p>
          <p className="mt-1 text-sm font-bold text-[#193652]">{kasus.kategori.nama}</p>
          {kasus.kategori.deskripsi && (
            <p className="mt-0.5 text-xs text-[#60748b]">{kasus.kategori.deskripsi}</p>
          )}
        </div>

        <div className="border-b border-[#f0f4f8] pb-3.5">
          <p className="text-[11px] font-medium text-[#71839c]">Pihak yang terlibat</p>
          <p className="mt-1 text-sm font-bold text-[#193652]">{pihakSummary}</p>
        </div>
      </div>

      {/* Daftar Pihak Terlibat (AC-01.3) */}
      {kasus.pihakTerlibat.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-bold text-[#193652]">Rincian Pihak yang Terlibat</p>
          <ul className="space-y-2">
            {kasus.pihakTerlibat.map((pihak) => {
              const peranCfg = PERAN_CONFIG[pihak.peran];
              return (
                <li
                  key={pihak.idPihak}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-[#e5edf2] bg-[#fafcfe] px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#193652]">{pihak.nama}</p>
                    {pihak.keterangan && (
                      <p className="mt-0.5 text-xs text-[#60748b]">{pihak.keterangan}</p>
                    )}
                  </div>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${peranCfg.badgeClass}`}
                  >
                    {peranCfg.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Informasi pelapor sesuai hak akses & privasi (AC-01.5) */}
      <div className="mt-5">
        {kasus.pelapor.isAnonim ? (
          <div
            data-testid="pelapor-privacy-masked"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d6e4ff] bg-[#f4f8ff] p-4"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#dbeafe] bg-white text-[#2563eb]">
                <UserLock className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[11px] font-medium text-[#71839c]">Informasi pelapor</p>
                <p className="mt-0.5 text-sm font-bold text-[#193652]">
                  Identitas terbatas sesuai pilihan privasi
                </p>
                <p className="mt-0.5 text-xs text-[#60748b]">
                  Detail identitas tidak ditampilkan pada halaman ini karena pelapor memilih pelaporan anonim.
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 rounded-full border border-[#bfdbfe] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2563eb]">
              <Check className="h-3 w-3" />
              Privasi aktif
            </span>
          </div>
        ) : (
          <div
            data-testid="pelapor-identity-visible"
            className="rounded-xl border border-[#e5edf2] bg-[#f8fafc] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#cceae5] bg-[#f0faf8] text-[#107b73]">
                  <UserCheck className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[11px] font-medium text-[#71839c]">Informasi pelapor</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-[#193652]">{kasus.pelapor.nama}</p>
                    {kasus.pelapor.jenisPengguna && (
                      <span className="rounded-full border border-[#dce6ec] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#475569]">
                        {JENIS_PENGGUNA_LABEL[kasus.pelapor.jenisPengguna]}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-2.5 py-1 text-[11px] font-semibold text-[#16a34a]">
                <Check className="h-3 w-3" />
                Identitas tersedia
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[#e5edf2] pt-3 sm:grid-cols-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8fa3b8]">
                  NIM / NIP
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#193652]">
                  {kasus.pelapor.nimNip ?? "-"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8fa3b8]">
                  Email
                </p>
                <p className="mt-0.5 truncate text-xs font-semibold text-[#193652]">
                  {kasus.pelapor.email ?? "-"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8fa3b8]">
                  No. HP
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#193652]">
                  {kasus.pelapor.noHp ?? "-"}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
