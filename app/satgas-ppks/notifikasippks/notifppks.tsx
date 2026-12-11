import Link from "next/link";

import {
  formatDateTimeWIB,
  getStatusLabel,
} from "../daftar-laporan/[id]/constants";

export type StatusChangeNotification = {
  id: string;
  laporanId: string;
  nomorKasus: string;
  statusLama: string | null;
  statusBaru: string | null;
  createdAt: string;
};

export default function NotifPPKS({
  notifications,
}: {
  notifications: StatusChangeNotification[];
}) {
  if (notifications.length === 0) {
    return (
      <section className="rounded-2xl border border-[#e5edf2] bg-white px-6 py-14 text-center shadow-sm">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#edf9f7] text-[#25877e]">
          <svg
            aria-hidden="true"
            className="h-6 w-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10 21h4" />
          </svg>
        </span>
        <h2 className="mt-4 text-sm font-extrabold text-[#193652]">
          Belum ada perubahan status
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-500">
          Perubahan status laporan akan tercatat di sini dan ditampilkan pada
          notifikasi pelapor.
        </p>
      </section>
    );
  }

  return (
    <section aria-label="Daftar perubahan status" className="space-y-3">
      {notifications.map((notification) => (
        <article
          key={notification.id}
          className="flex gap-4 rounded-2xl border border-[#e5edf2] bg-white p-4 shadow-sm sm:p-5"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#edf7fb] text-[#2784a3]">
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 7 10 17l-5-5" />
              <path d="M12 3a9 9 0 1 0 9 9" />
            </svg>
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#193652]">
                Status laporan diperbarui
              </h2>
              <time
                dateTime={notification.createdAt}
                className="text-[10px] text-slate-400"
              >
                {formatDateTimeWIB(notification.createdAt)}
              </time>
            </div>
            <p className="mt-2 break-words text-xs leading-5 text-slate-600">
              Laporan{" "}
              <span className="font-bold text-[#193652]">
                {notification.nomorKasus}
              </span>{" "}
              berubah dari{" "}
              <span className="font-bold text-[#193652]">
                {notification.statusLama
                  ? getStatusLabel(notification.statusLama)
                  : "status sebelumnya"}
              </span>{" "}
              menjadi{" "}
              <span className="font-bold text-[#193652]">
                {notification.statusBaru
                  ? getStatusLabel(notification.statusBaru)
                  : "status terbaru"}
              </span>
              . Pembaruan ini juga tersedia pada notifikasi pelapor.
            </p>
            <Link
              href={`/satgas-ppks/daftar-laporan/${encodeURIComponent(notification.laporanId)}`}
              className="mt-3 inline-flex text-[10px] font-bold text-[#25877e] hover:underline"
            >
              Lihat detail laporan
              <span aria-hidden="true" className="ml-1">
                →
              </span>
            </Link>
          </div>
        </article>
      ))}
    </section>
  );
}