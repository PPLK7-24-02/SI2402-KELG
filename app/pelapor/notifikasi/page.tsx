import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { authOptions } from "@/lib/auth";
import { PelaporHeader } from "../components/DashboardPengguna";
import SidebarPelapor from "../components/SidebarPelapor";
import { loadNotifications } from "./data";
import NotificationList, {
  NotificationSummary,
  type NotificationItem,
} from "./notifikasi";

export const metadata = {
  title: "Notifikasi | SAFE SPACE",
  description:
    "Lihat pemberitahuan pembuatan laporan dan perubahan status penanganan kasus.",
};

export const dynamic = "force-dynamic";

export default async function NotifikasiPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id || session.user.role !== "PELAPOR") {
    redirect("/login?callbackUrl=/pelapor/notifikasi");
  }

  const notifications = await loadNotifications(session.user.id);

  // Dipanggil berkala oleh Header (use server => tetap aman & terautentikasi).
  async function fetchNotifications(): Promise<NotificationItem[]> {
    "use server";

    const currentSession = await getServerSession(authOptions);
    if (!currentSession?.user?.id || currentSession.user.role !== "PELAPOR") {
      return [];
    }

    return loadNotifications(currentSession.user.id);
  }

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-[#f4f7fa] text-[#193652]">
      <SidebarPelapor emergencyReport={{ path: "/pelapor/emergency-report" }} />

      <main className="min-w-0 flex-1">
        <PelaporHeader
          title="Notifikasi"
          name={session.user.name?.trim() || "Pelapor"}
          userType="Pelapor"
          notificationReaderId={session.user.id}
          initialNotifications={notifications}
          fetchNotifications={fetchNotifications}
          pollIntervalMs={15000}
        />

        <div className="mx-auto w-full max-w-[1100px] px-5 pb-12 pt-7 sm:px-8 sm:pt-8 lg:px-9">
          <section className="mb-6 rounded-md border border-[#dfe7ed] bg-white px-6 py-6 sm:px-7">
            <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#26998f]">
              PEMBARUAN LAPORAN
            </p>
            <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-[25px] font-extrabold leading-tight text-[#193652]">
                  Notifikasi
                </h1>
                <p className="mt-2 max-w-2xl text-xs leading-6 text-slate-500">
                  Informasi saat laporan berhasil dibuat dan ketika status
                  penanganannya berubah.
                </p>
              </div>
              <Link
                href="/pelapor/case-tracking"
                className="inline-flex items-center rounded-md border border-[#dce8e7] px-3 py-2 text-[10px] font-bold text-[#287c74] transition hover:bg-[#f5fbfa]"
              >
                Lihat status laporan
              </Link>
            </div>

            <div className="mt-5 flex items-start gap-2.5 rounded-md bg-[#edf9f7] px-3 py-3">
              <svg
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-[#2c9a90]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <p className="text-[10px] leading-5 text-slate-600">
                Notifikasi hanya menampilkan ID kasus dan status terbaru.
                Kronologi serta informasi sensitif tidak ditampilkan.
              </p>
            </div>
          </section>

          <NotificationSummary notifications={notifications} />

          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#193652]">
              Semua notifikasi
            </h2>
            <span className="text-[10px] text-slate-400">
              {notifications.length} pemberitahuan
            </span>
          </div>

          <NotificationList notifications={notifications} />
        </div>
      </main>
    </div>
  );
}
