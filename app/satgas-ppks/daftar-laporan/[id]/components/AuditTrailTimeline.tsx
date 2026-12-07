"use client";

import { useMemo, useState } from "react";
import type {
  AuditActivityCategory,
  AuditActivityItem,
  AuditSortOrder,
} from "../audit-constants";
import {
  AUDIT_CATEGORY_CONFIG,
  AUDIT_ROLE_LABEL,
  sortAuditActivities,
} from "../audit-constants";
import { formatDateTimeWIB } from "../constants";
import { Clock, History, Lock } from "./icons";

interface AuditTrailTimelineProps {
  activities: AuditActivityItem[];
  loadError?: boolean;
}

const FILTER_OPTIONS: Array<{ value: "SEMUA" | AuditActivityCategory; label: string }> = [
  { value: "SEMUA", label: "Semua Aktivitas" },
  { value: "PERUBAHAN_STATUS", label: "Perubahan Status" },
  { value: "PENAMBAHAN_BUKTI", label: "Penambahan Bukti" },
  { value: "PENGHAPUSAN_BUKTI", label: "Penghapusan Bukti" },
  { value: "PERUBAHAN_HASIL_PEMERIKSAAN", label: "Hasil Pemeriksaan" },
  { value: "PERUBAHAN_KEPUTUSAN", label: "Keputusan" },
  { value: "PERUBAHAN_TINDAKAN_LANJUTAN", label: "Tindakan Lanjutan" },
];

export default function AuditTrailTimeline({
  activities,
  loadError = false,
}: AuditTrailTimelineProps) {
  const [sortOrder, setSortOrder] = useState<AuditSortOrder>("desc");
  const [categoryFilter, setCategoryFilter] = useState<"SEMUA" | AuditActivityCategory>(
    "SEMUA"
  );

  const visibleActivities = useMemo(() => {
    const filtered =
      categoryFilter === "SEMUA"
        ? activities
        : activities.filter((item) => item.kategori === categoryFilter);
    return sortAuditActivities(filtered, sortOrder);
  }, [activities, categoryFilter, sortOrder]);

  return (
    <section
      aria-labelledby="heading-audit-trail"
      data-testid="audit-trail-section"
      className="rounded-2xl border border-[#e5edf2] bg-white p-5 sm:p-6 shadow-sm"
    >
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#f0f4f8] pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="heading-audit-trail"
              className="flex items-center gap-2 text-base font-bold text-[#193652]"
            >
              <History className="h-4 w-4 text-[#107b73]" />
              Riwayat Aktivitas & Audit Trail Kasus
            </h2>
            <span
              data-testid="audit-readonly-badge"
              className="inline-flex items-center gap-1 rounded-full border border-[#dce6ec] bg-[#f8fafc] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]"
            >
              <Lock className="h-3 w-3 text-[#64748b]" />
              Read-only · Permanen
            </span>
          </div>
          <p className="mt-1 text-xs text-[#71839c]">
            Jejak kronologis seluruh aktivitas penanganan kasus dari database. Catatan audit tidak dapat diubah atau dihapus.
          </p>
        </div>

        {/* Sort & Filter Controls (AC-03) */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            id="select-filter-audit-kategori"
            aria-label="Filter jenis aktivitas audit"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as "SEMUA" | AuditActivityCategory)
            }
            className="h-9 rounded-xl border border-[#dce6ec] bg-white px-3 text-xs font-medium text-[#193652] outline-none focus:border-[#107b73] focus:ring-2 focus:ring-[#107b73]/20"
          >
            {FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Urutan kronologis riwayat aktivitas"
            className="inline-flex rounded-xl border border-[#dce6ec] bg-[#f8fafc] p-0.5"
          >
            <button
              type="button"
              id="btn-sort-audit-terbaru"
              aria-pressed={sortOrder === "desc"}
              onClick={() => setSortOrder("desc")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                sortOrder === "desc"
                  ? "bg-[#107b73] text-white shadow-sm"
                  : "text-[#60748b] hover:text-[#193652]"
              }`}
            >
              Terbaru
            </button>
            <button
              type="button"
              id="btn-sort-audit-terlama"
              aria-pressed={sortOrder === "asc"}
              onClick={() => setSortOrder("asc")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                sortOrder === "asc"
                  ? "bg-[#107b73] text-white shadow-sm"
                  : "text-[#60748b] hover:text-[#193652]"
              }`}
            >
              Terlama
            </button>
          </div>
        </div>
      </div>

      {/* Body */}
      {loadError ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-xs font-medium text-[#991b1b]"
        >
          Riwayat aktivitas kasus gagal dimuat dari database. Muat ulang halaman untuk mencoba lagi.
        </div>
      ) : visibleActivities.length === 0 ? (
        <div className="mt-4 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#dce6ec] bg-[#fafcfe] py-10 text-center text-[#94a3b8]">
          <Clock className="h-8 w-8 opacity-40" />
          <p className="text-xs font-semibold text-[#64748b]">
            Belum ada catatan aktivitas untuk kategori ini
          </p>
        </div>
      ) : (
        <ol className="mt-5 space-y-0" data-testid="audit-trail-timeline">
          {visibleActivities.map((item, idx) => {
            const isLast = idx === visibleActivities.length - 1;
            const catCfg =
              AUDIT_CATEGORY_CONFIG[item.kategori] ??
              AUDIT_CATEGORY_CONFIG.AKTIVITAS_LAINNYA;

            return (
              <li
                key={item.idAktivitas}
                data-testid={`audit-item-${item.idAktivitas}`}
                className={`relative flex gap-4 ${isLast ? "" : "pb-5"}`}
              >
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[13px] top-[28px] bottom-0 w-0.5 bg-[#e5edf2]"
                  />
                )}

                <span
                  className={`relative z-10 mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
                    idx === 0 && sortOrder === "desc"
                      ? "border-[#107b73] bg-[#107b73] text-white"
                      : "border-[#cceae5] bg-[#f0faf8] text-[#107b73]"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                </span>

                <div className="min-w-0 flex-1 rounded-xl border border-[#e5edf2] bg-[#fafcfe] px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${catCfg.badgeClass}`}
                      >
                        {catCfg.label}
                      </span>
                      <p className="text-sm font-bold text-[#193652]">
                        {item.jenisAktivitas}
                      </p>
                    </div>

                    <time
                      dateTime={item.timestamp}
                      className="text-[11px] font-medium text-[#71839c]"
                    >
                      {formatDateTimeWIB(item.timestamp)}
                    </time>
                  </div>

                  <p className="mt-1.5 text-xs leading-relaxed text-[#334155]">
                    {item.ringkasan}
                  </p>

                  {item.catatan && (
                    <p className="mt-2 rounded-lg border border-[#e5edf2] bg-white px-3 py-2 text-xs text-[#475569]">
                      {item.catatan}
                    </p>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#eef3f7] pt-2 text-[11px] text-[#64748b]">
                    <span>
                      Pelaku:{" "}
                      <strong className="font-semibold text-[#193652]">
                        {item.pelaku.nama}
                      </strong>{" "}
                      ({item.pelaku.id})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Peran: {AUDIT_ROLE_LABEL[item.pelaku.role]}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
