import type { RiwayatStatusDTO, StatusLaporanValue } from "./types";
import { formatDateShort, getStatusLabel, STATUS_CONFIG } from "../constants";
import { Check, Info } from "./icons";
import { StatusBadge } from "./StatusBadge";

interface StatusHistoryPanelProps {
  currentStatus: StatusLaporanValue;
  updatedAt: string;
  createdAt: string;
  riwayatStatus: RiwayatStatusDTO[];
}

export default function StatusHistoryPanel({
  currentStatus,
  updatedAt,
  createdAt,
  riwayatStatus,
}: StatusHistoryPanelProps) {
  const statusCfg = STATUS_CONFIG[currentStatus];

  return (
    <div className="space-y-5">
      {/* Card: Status Saat Ini */}
      <section
        aria-label="Status Saat Ini"
        className="rounded-2xl border border-[#e5edf2] bg-white p-5 shadow-sm"
      >
        <p className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#8fa3b8]">
          STATUS SAAT INI
        </p>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <StatusBadge status={currentStatus} />
          <span className="text-[11px] font-medium text-[#71839c]">
            Diperbarui {formatDateShort(updatedAt)} WIB
          </span>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#475569]">
          {statusCfg.deskripsi}
        </p>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-3 py-2.5 text-[11px] text-[#1e40af]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563eb]" />
          <span>
            Status ditetapkan melalui peninjauan petugas Satgas PPKS yang berwenang.
          </span>
        </div>
      </section>

      {/* Card: Riwayat Perubahan Status (AC-04) */}
      <section
        aria-labelledby="heading-riwayat-status"
        className="rounded-2xl border border-[#e5edf2] bg-white p-5 shadow-sm"
      >
        <div className="border-b border-[#f0f4f8] pb-3.5">
          <h2 id="heading-riwayat-status" className="text-base font-bold text-[#193652]">
            Riwayat Status
          </h2>
          <p className="mt-0.5 text-xs text-[#71839c]">
            Perubahan status terbaru ditampilkan lebih dahulu.
          </p>
        </div>

        <ol className="mt-4 space-y-0" data-testid="riwayat-status-list">
          {riwayatStatus.map((entry, idx) => {
            const transitionText =
              entry.statusLama && entry.statusBaru
                ? `Status diubah dari ${getStatusLabel(entry.statusLama)} menjadi ${getStatusLabel(entry.statusBaru)}.`
                : entry.statusBaru
                ? `Status ditetapkan menjadi ${getStatusLabel(entry.statusBaru)}.`
                : null;

            return (
              <li key={entry.idRiwayat} className="relative flex gap-3 pb-5">
                {/* Vertical connector line down to baseline event */}
                <span
                  aria-hidden="true"
                  className="absolute left-[11px] top-[26px] bottom-0 w-0.5 bg-[#e5edf2]"
                />

                <span
                  className={`relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                    idx === 0
                      ? "bg-[#107b73] text-white shadow-sm shadow-[#107b73]/30"
                      : "bg-[#e7f5f3] text-[#107b73]"
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#193652]">
                    {entry.jenisAktivitas}
                  </p>

                  {transitionText && (
                    <p className="mt-0.5 text-xs font-medium text-[#475569]">
                      {transitionText}
                    </p>
                  )}

                  {entry.statusLama && entry.statusBaru && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded-md bg-[#f1f5f9] px-2 py-0.5 font-semibold text-[#475569]">
                        {getStatusLabel(entry.statusLama)}
                      </span>
                      <span aria-hidden="true" className="text-[#94a3b8]">
                        →
                      </span>
                      <span className="rounded-md bg-[#f0faf8] px-2 py-0.5 font-semibold text-[#107b73]">
                        {getStatusLabel(entry.statusBaru)}
                      </span>
                    </div>
                  )}

                  {entry.catatan && (
                    <p className="mt-2 rounded-lg border border-[#e5edf2] bg-[#f8fafc] px-2.5 py-2 text-xs text-[#475569]">
                      {entry.catatan}
                    </p>
                  )}

                  <p className="mt-1.5 text-[11px] font-medium text-[#60748b]">
                    {entry.satgasNama} ({entry.satgasId}) · Petugas Satgas PPKS
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#94a3b8]">
                    {formatDateShort(entry.createdAt)} WIB
                  </p>
                </div>
              </li>
            );
          })}

          {/* Baseline report submission item */}
          <li className="relative flex gap-3 pt-0.5">
            <span className="relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e7f5f3] text-[#107b73]">
              <Check className="h-3.5 w-3.5" />
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#193652]">Laporan diterima</p>
              <p className="mt-0.5 text-xs text-[#475569]">
                Laporan masuk melalui formulir pelaporan SAFE SPACE.
              </p>
              <p className="mt-1 text-[11px] font-medium text-[#60748b]">
                Sistem SAFE SPACE
              </p>
              <p className="mt-0.5 text-[11px] text-[#94a3b8]">
                {formatDateShort(createdAt)} WIB
              </p>
            </div>
          </li>
        </ol>
      </section>
    </div>
  );
}
