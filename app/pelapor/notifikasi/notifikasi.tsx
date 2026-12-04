import Link from "next/link";

/**
 * US-12 — bentuk data notifikasi yang aman dikirim ke UI.
 * Sengaja hanya memuat ID kasus, status, dan waktu. Tidak ada kronologi
 * maupun data pribadi pelapor lain.
 */
export type NotificationItem = {
  id: string;
  type: "created" | "status";
  caseId: string;
  status?: string;
  createdAt: string;
};

export const STATUS_LABELS: Record<string, string> = {
  DITERIMA: "Diterima",
  DIVERIFIKASI: "Diverifikasi",
  DITANGANI: "Sedang ditangani",
  SELESAI: "Selesai",
  TIDAK_VALID: "Tidak valid",
};

export function getStatusLabel(status?: string) {
  if (!status) return "diperbarui";
  return STATUS_LABELS[status] ?? status;
}

export function formatNotificationDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function sortNotifications(
  items: NotificationItem[],
): NotificationItem[] {
  return [...items].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

function NotificationIcon({ type }: { type: NotificationItem["type"] }) {
  const isCreated = type === "created";

  return (
    <span
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
        isCreated ? "bg-[#edf8f0] text-[#4c9f62]" : "bg-[#edf7fb] text-[#2784a3]"
      }`}
    >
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
        {isCreated ? (
          <>
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
            <path d="M14 2v6h6M8 13h8M8 17h5" />
            <path d="m8 9 1 1 2-2" />
          </>
        ) : (
          <>
            <path d="M20 7 10 17l-5-5" />
            <path d="M12 3a9 9 0 1 0 9 9" />
          </>
        )}
      </svg>
    </span>
  );
}

function NotificationCard({ notification }: { notification: NotificationItem }) {
  const isCreated = notification.type === "created";

  return (
    <article className="flex gap-4 rounded-md border border-[#dfe7ed] bg-white p-4 sm:p-5">
      <NotificationIcon type={notification.type} />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#193652]">
            {isCreated ? "Laporan berhasil dibuat" : "Status laporan diperbarui"}
          </h3>
          <time
            dateTime={notification.createdAt}
            className="text-[10px] text-slate-400"
          >
            {formatNotificationDate(notification.createdAt)}
          </time>
        </div>

        <p className="mt-2 break-words text-xs leading-5 text-slate-600">
          {isCreated ? (
            <>
              Laporan berhasil dikirim dengan ID kasus{" "}
              <span className="font-bold text-[#193652]">
                {notification.caseId}
              </span>
              .
            </>
          ) : (
            <>
              Status terbaru laporan{" "}
              <span className="font-bold text-[#193652]">
                {notification.caseId}
              </span>{" "}
              adalah{" "}
              <span className="font-bold text-[#193652]">
                {getStatusLabel(notification.status)}
              </span>
              .
            </>
          )}
        </p>

        <Link
          href="/pelapor/case-tracking"
          className="mt-3 inline-flex text-[10px] font-bold text-[#25877e] hover:underline"
        >
          Lihat status laporan
          <span aria-hidden="true" className="ml-1">
            →
          </span>
        </Link>
      </div>
    </article>
  );
}

function EmptyState() {
  return (
    <section className="rounded-md border border-[#dfe7ed] bg-white px-6 py-14 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#edf8f7] text-[#25877e]">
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
        Belum ada notifikasi
      </h2>
      <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-500">
        Notifikasi akan muncul setelah laporan berhasil dibuat atau status
        penanganannya berubah.
      </p>
      <Link
        href="/pelapor/buat-laporan"
        className="mt-5 inline-flex rounded-md bg-[#107b73] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#0c6b64]"
      >
        Buat Laporan
      </Link>
    </section>
  );
}

export function NotificationSummary({
  notifications,
}: {
  notifications: NotificationItem[];
}) {
  const createdCount = notifications.filter((item) => item.type === "created").length;
  const statusCount = notifications.length - createdCount;

  return (
    <div className="mb-4 grid gap-3 sm:grid-cols-2">
      <div className="rounded-md border border-[#dfe7ed] bg-white px-4 py-3">
        <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400">
          Laporan dibuat
        </p>
        <p className="mt-1 text-lg font-extrabold text-[#193652]">{createdCount}</p>
      </div>
      <div className="rounded-md border border-[#dfe7ed] bg-white px-4 py-3">
        <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400">
          Perubahan status
        </p>
        <p className="mt-1 text-lg font-extrabold text-[#193652]">{statusCount}</p>
      </div>
    </div>
  );
}

export default function NotificationList({
  notifications,
}: {
  notifications: NotificationItem[];
}) {
  if (notifications.length === 0) return <EmptyState />;

  return (
    <section aria-label="Daftar notifikasi" className="space-y-3">
      {notifications.map((notification) => (
        <NotificationCard key={notification.id} notification={notification} />
      ))}
    </section>
  );
}
