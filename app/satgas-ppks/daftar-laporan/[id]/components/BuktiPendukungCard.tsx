"use client";

import { useRef, useState } from "react";
import type { BuktiCCTVDTO, BuktiLaporanDTO } from "./types";
import { formatDateShort } from "../constants";
import { ArrowRight, Download, Eye, FileImage, FileText, Info, Video } from "./icons";

interface BuktiPendukungCardProps {
  buktiLaporan: BuktiLaporanDTO[];
  buktiCCTV: BuktiCCTVDTO[];
}

function formatFileLabel(mime: string): string {
  const map: Record<string, string> = {
    "image/jpeg": "JPG",
    "image/png": "PNG",
    "image/webp": "WEBP",
    "application/pdf": "PDF",
    "application/msword": "DOC",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
    "audio/mpeg": "MP3",
    "audio/wav": "WAV",
    "audio/ogg": "OGG",
    "audio/mp4": "M4A",
    "audio/webm": "WEBA",
    "video/mp4": "MP4",
    "video/webm": "WEBM",
    "video/quicktime": "MOV",
  };
  return map[mime.toLowerCase()] ?? mime.split("/")[1]?.toUpperCase() ?? "BERKAS";
}

function isImageType(mime: string): boolean {
  return mime.toLowerCase().startsWith("image/");
}

function isVideoType(mime: string): boolean {
  return mime.toLowerCase().startsWith("video/");
}

function CctvEvidenceCard({ cctv }: { cctv: BuktiCCTVDTO }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasError, setHasError] = useState(false);
  const playable = cctv.videoTersedia && Boolean(cctv.videoUrl);

  return (
    <div
      data-testid={`bukti-cctv-item-${cctv.idBuktiCCTV}`}
      className="rounded-xl border border-[#e5edf2] bg-[#fafcfe] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#bfdbfe] bg-[#eff6ff] text-[#2563eb]">
            <Video className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#193652]">
              {playable ? "Cuplikan rekaman CCTV" : "Referensi rekaman CCTV"} · {cctv.kodeKamera}
            </p>
            <p className="mt-0.5 text-[11px] text-[#71839c]">
              {cctv.posisi} · {formatDateShort(cctv.timestampMulai)} –{" "}
              {formatDateShort(cctv.timestampAkhir)} WIB
            </p>
            {cctv.catatan && (
              <p className="mt-0.5 text-xs text-[#60748b]">{cctv.catatan}</p>
            )}
          </div>
        </div>

        {playable && cctv.videoUrl ? (
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-2.5 py-1 text-[10px] font-bold text-[#16a34a]">
              Video tersedia
            </span>
            <a
              href={cctv.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce6ec] bg-white px-3 py-1.5 text-xs font-bold text-[#193652] transition hover:border-[#107b73] hover:bg-[#f0faf8] hover:text-[#107b73]"
            >
              <Eye className="h-3.5 w-3.5" />
              Buka Video
              <ArrowRight className="h-3 w-3" />
            </a>
          </div>
        ) : (
          <span className="rounded-lg border border-[#dce6ec] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#60748b]">
            Referensi saja · video belum tersedia
          </span>
        )}
      </div>

      {playable && cctv.videoUrl && (
        <div className="mt-3 overflow-hidden rounded-xl border border-[#dce6ec] bg-[#0f2133]">
          <video
            ref={videoRef}
            controls
            playsInline
            preload="metadata"
            src={cctv.videoUrl}
            aria-label={`Pemutar cuplikan bukti CCTV ${cctv.kodeKamera}`}
            className="aspect-video w-full bg-[#0f2133]"
            onError={() => setHasError(true)}
          />
          {hasError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 border-t border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              <span>File video bukti CCTV gagal dimuat. Periksa sesi atau ketersediaan file.</span>
              <button
                type="button"
                onClick={() => {
                  setHasError(false);
                  videoRef.current?.load();
                }}
                className="font-bold underline"
              >
                Muat ulang video
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function BuktiPendukungCard({
  buktiLaporan,
  buktiCCTV,
}: BuktiPendukungCardProps) {
  const totalItems = buktiLaporan.length + buktiCCTV.length;

  return (
    <section
      aria-labelledby="heading-bukti-pendukung"
      className="rounded-2xl border border-[#e5edf2] bg-white p-5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="heading-bukti-pendukung" className="text-base font-bold text-[#193652]">
            Bukti Pendukung
          </h2>
          <p className="mt-0.5 text-xs text-[#71839c]">
            Berkas lampiran dan referensi yang ditautkan ke kasus ini.
          </p>
        </div>

        <span className="rounded-full border border-[#e5edf2] bg-[#f8fafc] px-3 py-1 text-[11px] font-bold text-[#475569]">
          {totalItems} item
        </span>
      </div>

      {totalItems === 0 ? (
        <div className="mt-4 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#dce6ec] bg-[#fafcfe] py-10 text-center text-[#94a3b8]">
          <FileText className="h-8 w-8 opacity-40" />
          <p className="text-xs font-semibold text-[#64748b]">
            Belum ada lampiran bukti pendukung
          </p>
          <p className="text-[11px]">
            Pelapor tidak menyertakan berkas tambahan saat mengirim laporan ini.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {buktiLaporan.map((item) => {
            const label = formatFileLabel(item.tipeFile);
            const image = isImageType(item.tipeFile);
            const video = isVideoType(item.tipeFile);
            const downloadHref = `/api/laporan/bukti/${item.idBukti}`;

            return (
              <div
                key={item.idBukti}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5edf2] bg-[#fafcfe] px-4 py-3 transition hover:border-[#cbd5e1]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                      image
                        ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#16a34a]"
                        : video
                        ? "border-[#ddd6fe] bg-[#f5f3ff] text-[#7c3aed]"
                        : "border-[#fecaca] bg-[#fef2f2] text-[#dc2626]"
                    }`}
                  >
                    {image ? (
                      <FileImage className="h-4 w-4" />
                    ) : video ? (
                      <Video className="h-4 w-4" />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )}
                  </span>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#193652]">
                      {item.namaFile}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#71839c]">
                      {label} · Diunggah {formatDateShort(item.uploadAt)} WIB
                    </p>
                  </div>
                </div>

                <a
                  href={downloadHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce6ec] bg-white px-3 py-1.5 text-xs font-bold text-[#193652] transition hover:border-[#107b73] hover:bg-[#f0faf8] hover:text-[#107b73]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Lihat Bukti
                  <ArrowRight className="h-3 w-3" />
                </a>
              </div>
            );
          })}

          {buktiCCTV.map((cctv) => (
            <CctvEvidenceCard key={cctv.idBuktiCCTV} cctv={cctv} />
          ))}
        </div>
      )}

      <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#e5edf2] bg-[#f8fafc] px-3.5 py-2.5 text-[11px] text-[#60748b]">
        <Info className="h-3.5 w-3.5 shrink-0 text-[#8fa3b8]" />
        <span>
          Lampiran disimpan secara privat dan hanya dapat diakses oleh petugas Satgas PPKS terautentikasi.
        </span>
      </div>
    </section>
  );
}
