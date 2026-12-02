
"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useState, useSyncExternalStore } from "react";

import {
  BookOpen,
  ChevronRight,
  FileText,
  LayoutDashboard,
  Search,
  ShieldCheck,
} from "./icons";

// ======================================================
// TYPES
// ======================================================

type SidebarPelaporProps = {
  emergencyReport?: {
    path: string;
  };
};

type PelaporHeaderProps = {
  title?: string;
  name?: string | null;
  userType?: string;
  notificationCount?: number;
  notificationReaderId?: string;
  notificationHref?: string;
  initialNotifications?: PelaporNotification[];
  fetchNotifications?: () => Promise<PelaporNotification[]>;
  pollIntervalMs?: number;
};

export type PelaporNotification = {
  id: string;
  type: "created" | "status";
  caseId: string;
  status?: string;
  createdAt: string;
};

// ======================================================
// NAVIGATION
// ======================================================

const NAV_ITEMS = [
  { href: "/pelapor", label: "Dashboard", icon: LayoutDashboard },
  { href: "/pelapor/buat-laporan", label: "Buat Laporan", icon: FileText },
  {
    href: "/pelapor/case-tracking",
    label: "Lihat Status Laporan",
    icon: Search,
  },
  { href: "/pelapor/edukasi", label: "Edukasi", icon: BookOpen },
];

const MOBILE_NAV_ITEMS = [
  NAV_ITEMS[0],
  NAV_ITEMS[1],
  null,
  NAV_ITEMS[2],
  NAV_ITEMS[3],
];

// ======================================================
// HELPER
// ======================================================

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function formatNotificationDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

const notificationStatusLabels: Record<string, string> = {
  DITERIMA: "Diterima",
  REVIEW: "Dalam Review",
  DIVERIFIKASI: "Diverifikasi",
  DITANGANI: "Ditangani",
  SELESAI: "Selesai",
  TIDAK_VALID: "Tidak Valid",
  DITUTUP: "Ditutup",
};

const EMPTY_NOTIFICATIONS: PelaporNotification[] = [];
const READ_NOTIFICATIONS_EVENT = "safespace:pelapor-notifications-read";

function notificationSignature(items: PelaporNotification[]) {
  return items.map((item) => `${item.id}:${item.createdAt}`).join("|");
}

function subscribeToReadNotifications(
  storageKey: string | null,
  onStoreChange: () => void,
) {
  if (!storageKey) return () => {};

  const handleStorage = (event: StorageEvent) => {
    if (event.key === storageKey) onStoreChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(READ_NOTIFICATIONS_EVENT, onStoreChange);

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(READ_NOTIFICATIONS_EVENT, onStoreChange);
  };
}

function getReadNotificationsSnapshot(storageKey: string | null) {
  if (!storageKey) return "[]";
  try {
    return window.localStorage.getItem(storageKey) ?? "[]";
  } catch {
    return "__unavailable__";
  }
}

function getReadNotificationIds(snapshot: string) {
  if (snapshot === "__unavailable__") return new Set<string>();

  try {
    const values: unknown = JSON.parse(snapshot);
    if (Array.isArray(values) && values.every((value) => typeof value === "string")) {
      return new Set(values);
    }
  } catch {
    return new Set<string>();
  }

  return new Set<string>();
}

// ======================================================
// HEADER PELAPOR
// ======================================================

export function PelaporHeader({
  title = "Dashboard Saya",
  name,
  userType = "Pelapor",
  notificationCount,
  notificationReaderId,
  notificationHref = "/pelapor/notifikasi",
  initialNotifications = EMPTY_NOTIFICATIONS,
  fetchNotifications,
  pollIntervalMs = 15000,
}: PelaporHeaderProps) {
  const displayName = name?.trim() || "Memuat akun";
  const [isOpen, setIsOpen] = useState(false);
  const readStorageKey = notificationReaderId
    ? `safespace:pelapor:notifications-read:${notificationReaderId}`
    : null;
  const readSnapshot = useSyncExternalStore(
    (onStoreChange) =>
      subscribeToReadNotifications(readStorageKey, onStoreChange),
    () => getReadNotificationsSnapshot(readStorageKey),
    () => "[]",
  );
  const readNotificationIds = getReadNotificationIds(readSnapshot);
  const initialSignature = notificationSignature(initialNotifications);
  const [notificationState, setNotificationState] = useState({
    signature: initialSignature,
    items: initialNotifications,
  });
  const notifications =
    notificationState.signature === initialSignature
      ? notificationState.items
      : initialNotifications;
  const [pollError, setPollError] = useState("");
  const unreadCount = notificationReaderId
    ? notifications.filter((item) => !readNotificationIds.has(item.id)).length
    : notificationCount ?? notifications.length;

  useEffect(() => {
    if (!fetchNotifications) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const latest = await fetchNotifications();
        if (!cancelled) {
          setNotificationState({
            signature: initialSignature,
            items: latest,
          });
          setPollError("");
        }
      } catch {
        if (!cancelled) {
          setPollError("Notifikasi belum dapat diperbarui. Coba muat ulang.");
        }
      }
    };

    const interval = setInterval(() => void poll(), pollIntervalMs);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [fetchNotifications, initialSignature, pollIntervalMs]);

  function markNotificationAsRead(notificationId: string) {
    if (!readStorageKey || readNotificationIds.has(notificationId)) return;

    try {
      window.localStorage.setItem(
        readStorageKey,
        JSON.stringify([...readNotificationIds, notificationId]),
      );
      window.dispatchEvent(new Event(READ_NOTIFICATIONS_EVENT));
      setPollError("");
    } catch {
      setPollError("Status baca notifikasi tidak dapat disimpan di browser ini.");
    }
  }

  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[#e5ebf1] bg-white px-4 py-3 sm:gap-4 sm:px-8">
      {/* Logo dan Judul */}
      <div className="flex min-w-0 items-center gap-2.5">
        <Image
          src="/logo_safespace.png"
          alt="Logo SAFE SPACE"
          width={32}
          height={39}
          className="h-9 w-auto shrink-0 object-contain"
          priority
        />

        <div className="min-w-0">
          <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#0d8277]">
            Portal Pelapor
          </p>

          <h1 className="mt-0.5 truncate text-sm font-bold text-[#193652]">
            {title}
          </h1>
        </div>
      </div>

      {/* Notifikasi dan Profil */}
      <div className="ml-auto flex items-center gap-3 sm:gap-4">
        <div className="relative">
          <button
            type="button"
            aria-label={`Notifikasi, ${unreadCount} belum dibaca`}
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            onClick={() => setIsOpen((open) => !open)}
            className="relative rounded-full p-2 text-slate-500 transition hover:bg-slate-50 hover:text-[#0d8277]"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-[18px] w-[18px]"
            >
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
              <path d="M10 21h4" />
            </svg>
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-500" />
            )}
          </button>

          {isOpen && (
            <div
              role="dialog"
              aria-label="Notifikasi terbaru"
              className="absolute right-0 top-full z-50 mt-2 w-[320px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-md border border-[#dfe7ed] bg-white shadow-xl"
            >
              <div className="flex items-center justify-between border-b border-[#edf1f4] px-4 py-3">
                <p className="text-[11px] font-extrabold text-[#193652]">
                  Notifikasi terbaru
                </p>
                <span className="text-[9px] text-slate-400">
                  {notifications.length} notifikasi
                </span>
              </div>
              {pollError && (
                <p role="alert" className="px-4 py-2 text-[10px] text-rose-700">
                  {pollError}
                </p>
              )}
              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="px-4 py-7 text-center text-[11px] text-slate-500">
                    Belum ada notifikasi.
                  </p>
                ) : (
                  notifications.slice(0, 5).map((notification) => (
                    <button
                      type="button"
                      key={notification.id}
                      onClick={() => markNotificationAsRead(notification.id)}
                      aria-pressed={readNotificationIds.has(notification.id)}
                      className={`w-full border-b border-slate-50 px-4 py-3 text-left last:border-b-0 hover:bg-[#f5fbfa] ${
                        readNotificationIds.has(notification.id)
                          ? ""
                          : "bg-[#f5fbfa]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[11px] font-bold text-[#193652]">
                          {notification.type === "created"
                            ? "Laporan berhasil dibuat"
                            : "Status laporan diperbarui"}
                        </p>
                        <time
                          dateTime={notification.createdAt}
                          className="shrink-0 text-[9px] text-slate-400"
                        >
                          {formatNotificationDate(notification.createdAt)}
                        </time>
                      </div>
                      <p className="mt-1 text-[10px] leading-4 text-slate-600">
                        {notification.type === "created" ? (
                          <>
                            ID kasus{" "}
                            <span className="font-bold text-[#193652]">
                              {notification.caseId}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="font-bold text-[#193652]">
                              {notification.caseId}
                            </span>{" "}
                            →{" "}
                            {notificationStatusLabels[notification.status ?? ""] ??
                              notification.status ??
                              "diperbarui"}
                          </>
                        )}
                      </p>
                    </button>
                  ))
                )}
              </div>
              <Link
                href={notificationHref}
                onClick={() => setIsOpen(false)}
                className="block border-t border-[#edf1f4] px-4 py-3 text-center text-[10px] font-bold text-[#25877e] transition hover:bg-[#f5fbfa]"
              >
                Lihat semua notifikasi
              </Link>
            </div>
          )}
        </div>

        <span className="h-6 border-l border-slate-200" />

        {/* Profil Pengguna */}
        <details className="group relative">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg p-1.5 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e6f4f2] text-[10px] font-bold text-[#0d8277]">
              {name?.trim() ? getInitials(displayName) : "—"}
            </span>

            <span className="hidden text-left sm:block">
              <span className="block max-w-[150px] truncate text-[11px] font-semibold text-[#193652]">
                {displayName}
              </span>

              <span className="block text-[9px] text-slate-400">{userType}</span>
            </span>

            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3.5 w-3.5 rotate-90 text-slate-400 transition-transform group-open:-rotate-90"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </summary>

          {/* Dropdown Profil */}
          <div className="absolute right-0 top-full z-30 mt-2 w-48 rounded-lg border border-[#e1e8ef] bg-white p-1.5 shadow-lg">
            <div className="border-b border-slate-100 px-3 py-2 sm:hidden">
              <p className="truncate text-[11px] font-semibold text-[#193652]">
                {displayName}
              </p>

              <p className="text-[9px] text-slate-400">{userType}</p>
            </div>

            <button
              type="button"
              onClick={() => void signOut({ callbackUrl: "/login" })}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4 rotate-180"
              >
                <path d="M5 12h14m-6-6 6 6-6 6" />
              </svg>

              Logout
            </button>
          </div>
        </details>
      </div>
    </header>
  );
}

// ======================================================
// SIDEBAR PELAPOR
// ======================================================

export default function SidebarPelapor({
  emergencyReport,
}: SidebarPelaporProps) {
  const pathname = usePathname();

  return (
    <>
      {/* SIDEBAR DESKTOP */}
      <aside
        id="pelapor-sidebar"
        className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-[#0f2133] text-white lg:flex lg:self-start"
      >
        {/* Logo Sidebar */}
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#107b73] text-white">
            <ShieldCheck className="h-5 w-5" />
          </span>

          <div>
            <p className="text-[13px] font-black tracking-wider">
              SAFE SPACE
            </p>

            <p className="text-[10px] text-white/50">
              Portal Pelapor
            </p>
          </div>
        </div>

        {/* Navigasi Sidebar */}
        <nav
          className="min-h-0 flex-1 overflow-y-auto px-3 py-4"
          aria-label="Navigasi Pelapor"
        >
          <p className="mb-2 px-2 text-[10px] font-bold tracking-[0.12em] text-white/40">
            MENU UTAMA
          </p>

          <ul className="space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/pelapor" &&
                  pathname.startsWith(`${item.href}/`));

              return (
                <li key={`${item.href}-${item.label}`}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                      isActive
                        ? "bg-[#107b73] text-white shadow-lg shadow-[#107b73]/30"
                        : "text-white/60 hover:bg-white/8 hover:text-white"
                    }`}
                  >
                    <item.icon className="h-[18px] w-[18px] shrink-0" />

                    <span className="flex-1">
                      {item.label}
                    </span>

                    {isActive && (
                      <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Informasi Privasi */}
        <div className="border-t border-white/10 px-4 py-4">
          <div className="flex items-start gap-3 rounded-xl bg-white/[0.06] p-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#80ddd2]" />

            <div>
              <p className="text-[11px] font-semibold">
                Privasi Anda dijaga
              </p>

              <p className="mt-1 text-[10px] leading-4 text-white/50">
                Hanya informasi yang dapat Anda akses yang ditampilkan.
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* MOBILE BOTTOM NAVIGATION */}
      {emergencyReport && (
        <div className="fixed inset-x-0 bottom-0 z-10 h-20 rounded-t-lg bg-white/95 shadow-[0_-8px_24px_rgba(25,54,82,0.12)] backdrop-blur-sm before:absolute before:left-1/2 before:-top-11 before:h-[88px] before:w-[88px] before:-translate-x-1/2 before:rounded-full before:bg-[#f3f6fa] before:content-[''] lg:hidden">
          {/* Emergency Button */}
          <Link
            href={emergencyReport.path}
            aria-label="Emergency Report"
            className="absolute -top-8 left-1/2 z-10 flex h-[76px] w-[76px] -translate-x-1/2 flex-col items-center justify-center gap-0.5 rounded-full bg-[#e0242f] text-white transition hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-300"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-6 w-6"
            >
              <path d="m12 3 10 18H2L12 3Z" />
              <path d="M12 9v5m0 3h.01" />
            </svg>

            <span className="text-[10px] font-semibold">
              Darurat
            </span>
          </Link>

          {/* Navigasi Mobile */}
          <nav
            aria-label="Navigasi cepat Pelapor"
            className="absolute inset-x-0 bottom-0 h-full"
          >
            <ul className="grid h-full grid-cols-5 items-end px-1 pb-3">
              {MOBILE_NAV_ITEMS.map((item) =>
                item ? (
                  <li
                    key={item.href}
                    className="h-full min-w-0"
                  >
                    <Link
                      href={item.href}
                      aria-current={
                        pathname === item.href ||
                        (item.href !== "/pelapor" &&
                          pathname.startsWith(`${item.href}/`))
                          ? "page"
                          : undefined
                      }
                      className={`flex h-full flex-col items-center justify-end gap-1 px-0.5 pb-3 text-center text-[9px] font-medium leading-3 ${
                        pathname === item.href ||
                        (item.href !== "/pelapor" &&
                          pathname.startsWith(`${item.href}/`))
                          ? "text-[#107b73]"
                          : "text-slate-500"
                      }`}
                    >
                      <item.icon className="h-5 w-5 shrink-0" />

                      <span className="max-w-full">
                        {item.label === "Lihat Status Laporan"
                          ? "Status Laporan"
                          : item.label}
                      </span>
                    </Link>
                  </li>
                ) : (
                  <li
                    key="emergency-slot"
                    aria-hidden="true"
                  />
                )
              )}
            </ul>
          </nav>
        </div>
      )}
    </>
  );
}
