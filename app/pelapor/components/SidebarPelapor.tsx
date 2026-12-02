
"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";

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
  notificationCount?: number;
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

// ======================================================
// HEADER PELAPOR
// ======================================================

export function PelaporHeader({
  title = "Dashboard Saya",
  name,
  notificationCount = 0,
}: PelaporHeaderProps) {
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
        {/* Notifikasi */}
        <Link
          href="/pelapor/notifikasi"
          aria-label={`Notifikasi, ${notificationCount} belum dibaca`}
          className="relative rounded-full p-2 text-slate-500 transition hover:bg-slate-50"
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

          {notificationCount > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[8px] font-bold text-white">
              {notificationCount > 9 ? "9+" : notificationCount}
            </span>
          )}
        </Link>

        <span className="h-6 border-l border-slate-200" />

        {/* Profil Pengguna */}
        <details className="group relative">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg p-1.5 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e6f4f2] text-[10px] font-bold text-[#0d8277]">
              {name ? getInitials(name) : "—"}
            </span>

            <span className="hidden text-left sm:block">
              <span className="block max-w-[150px] truncate text-[11px] font-semibold text-[#193652]">
                {name ?? "Memuat akun"}
              </span>

              <span className="block text-[9px] text-slate-400">
                Pelapor
              </span>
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
                {name ?? "Memuat akun"}
              </p>

              <p className="text-[9px] text-slate-400">Pelapor</p>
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
        className="hidden w-64 shrink-0 flex-col bg-[#0f2133] text-white lg:relative lg:inset-auto lg:z-auto lg:flex"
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
          className="flex-1 overflow-y-auto px-3 py-4"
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
