import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

import ReportForm from "./report-form";
import SidebarPelapor, {
  PelaporHeader,
  type PelaporNotification,
} from "../components/SidebarPelapor";
import { loadNotifications } from "../notifikasi/data";

export default async function BuatLaporanPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id || session.user.role !== "PELAPOR") {
    redirect("/login?callbackUrl=/pelapor/buat-laporan");
  }

  const [kategori, lokasi, notifications] = await Promise.all([
    prisma.kategoriKasus.findMany({
      where: {
        idKategori: {
          in: ["kat-01", "kat-02", "kat-03", "kat-04", "kat-05"],
        },
      },
      select: {
        idKategori: true,
        nama: true,
      },
      orderBy: {
        idKategori: "asc",
      },
    }),
    prisma.lokasi.findMany({
      select: {
        idLokasi: true,
        namaGedung: true,
        area: true,
      },
      orderBy: [
        { namaGedung: "asc" },
        { area: "asc" },
      ],
    }),
    loadNotifications(session.user.id),
  ]);

  async function fetchNotifications(): Promise<PelaporNotification[]> {
    "use server";

    const currentSession = await getServerSession(authOptions);
    if (!currentSession?.user?.id || currentSession.user.role !== "PELAPOR") {
      return [];
    }

    return loadNotifications(currentSession.user.id);
  }

  return (
    <div className="flex min-h-screen overflow-x-clip bg-[#f3f6fa] text-[#193652]">
      <SidebarPelapor
        emergencyReport={{ path: "/pelapor/emergency-report" }}
      />

      <main className="min-w-0 flex-1">
        <PelaporHeader
          title="Buat Laporan"
          name={session.user.name ?? "Pelapor"}
          notificationCount={notifications.length}
          notificationReaderId={session.user.id}
          initialNotifications={notifications}
          fetchNotifications={fetchNotifications}
        />
        <ReportForm
          categories={kategori}
          locations={lokasi}
          reporterName={session.user.name ?? "Pelapor"}
          reporterType={session.user.jenisPengguna ?? "Pelapor"}
        />
      </main>
    </div>
  );
}