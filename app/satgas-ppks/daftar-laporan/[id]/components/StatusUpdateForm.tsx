"use client";

import { useState, type FormEvent } from "react";
import type { StatusLaporanValue } from "./types";
import { MAX_CATATAN_LENGTH, STATUS_CONFIG, STATUS_LAPORAN_VALUES } from "../constants";
import { AlertTriangle, Check, CheckCircle, Info } from "./icons";

interface StatusUpdateFormProps {
  currentStatus: StatusLaporanValue;
  isSubmitting: boolean;
  errorMessage: string | null;
  successMessage: string | null;
  onSubmit: (statusBaru: StatusLaporanValue, catatan: string) => Promise<void>;
}

export default function StatusUpdateForm({
  currentStatus,
  isSubmitting,
  errorMessage,
  successMessage,
  onSubmit,
}: StatusUpdateFormProps) {
  const [selectedStatus, setSelectedStatus] = useState<StatusLaporanValue>(currentStatus);
  const [catatan, setCatatan] = useState("");
  const [lastSyncedStatus, setLastSyncedStatus] = useState<StatusLaporanValue>(currentStatus);

  if (lastSyncedStatus !== currentStatus) {
    setLastSyncedStatus(currentStatus);
    setSelectedStatus(currentStatus);
    setCatatan("");
  }

  const unchanged = selectedStatus === currentStatus;
  const remainingInvalid = catatan.trim().length > MAX_CATATAN_LENGTH;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || unchanged || remainingInvalid) return;
    await onSubmit(selectedStatus, catatan.trim());
  }

  return (
    <section
      aria-labelledby="heading-status-tindak-lanjut"
      className="rounded-2xl border border-[#e5edf2] bg-white p-5 sm:p-6 shadow-sm"
    >
      <div className="border-b border-[#f0f4f8] pb-4">
        <h2 id="heading-status-tindak-lanjut" className="text-base font-bold text-[#193652]">
          Status dan Tindak Lanjut
        </h2>
        <p className="mt-0.5 text-xs text-[#71839c]">
          Perbarui status penanganan laporan dan tambahkan catatan perubahan status jika diperlukan.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3.5 py-3 text-xs font-medium text-[#991b1b]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#dc2626]" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-3.5 py-3 text-xs font-medium text-[#166534]"
          >
            <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#16a34a]" />
            <span>{successMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-[240px_1fr]">
          <div>
            <label
              htmlFor="select-status-laporan"
              className="mb-1.5 block text-xs font-semibold text-[#193652]"
            >
              Perbarui status laporan
            </label>
            <select
              id="select-status-laporan"
              name="statusBaru"
              value={selectedStatus}
              disabled={isSubmitting}
              onChange={(e) => setSelectedStatus(e.target.value as StatusLaporanValue)}
              className="h-10 w-full rounded-xl border border-[#dce6ec] bg-white px-3 text-sm font-medium text-[#193652] outline-none transition focus:border-[#107b73] focus:ring-2 focus:ring-[#107b73]/20 disabled:bg-[#f8fafc]"
            >
              {STATUS_LAPORAN_VALUES.map((statusKey) => (
                <option key={statusKey} value={statusKey}>
                  {STATUS_CONFIG[statusKey].label}
                  {statusKey === currentStatus ? " (Saat ini)" : ""}
                </option>
              ))}
            </select>
            {unchanged && (
              <p className="mt-1.5 text-[11px] text-[#71839c]">
                Pilih status baru untuk mencatat pembaruan status.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="input-catatan-status"
              className="mb-1.5 block text-xs font-semibold text-[#193652]"
            >
              Catatan tindak lanjut PPKS{" "}
              <span className="font-normal text-[#8fa3b8]">(opsional)</span>
            </label>
            <textarea
              id="input-catatan-status"
              name="catatan"
              rows={3}
              maxLength={MAX_CATATAN_LENGTH}
              value={catatan}
              disabled={isSubmitting}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Tuliskan alasan perubahan status atau ringkasan langkah tindak lanjut..."
              className="w-full rounded-xl border border-[#dce6ec] bg-white px-3.5 py-2.5 text-sm text-[#193652] outline-none transition placeholder:text-[#a0afbd] focus:border-[#107b73] focus:ring-2 focus:ring-[#107b73]/20 disabled:bg-[#f8fafc]"
            />
            <div className="mt-1 flex items-center justify-between text-[11px] text-[#8fa3b8]">
              <span>Catatan hanya terlihat oleh Satgas PPKS.</span>
              <span>
                {catatan.length}/{MAX_CATATAN_LENGTH}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f0f4f8] pt-4">
          <div className="flex items-center gap-2 text-xs text-[#71839c]">
            <Info className="h-3.5 w-3.5 shrink-0 text-[#8fa3b8]" />
            <span>
              Perubahan status, waktu pembaruan, dan identitas petugas akan dicatat otomatis di Riwayat Status.
            </span>
          </div>

          <button
            type="submit"
            id="btn-simpan-pembaruan-status"
            disabled={isSubmitting || unchanged || remainingInvalid}
            className="inline-flex items-center gap-2 rounded-xl bg-[#107b73] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0d655e] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {isSubmitting ? "Menyimpan..." : "Simpan Pembaruan"}
          </button>
        </div>
      </form>
    </section>
  );
}
