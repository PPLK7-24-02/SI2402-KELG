import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import SatgasFrame from "../components/SatgasFrame";
import { verifySatgasActor } from "../daftar-laporan/[id]/service";
import NotifPPKS, { type StatusChangeNotification } from "./notifppks";
import AiNotifications from "./ai-notifications";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Notifikasi | SAFE SPACE Satgas PPKS",
  description: "Notifikasi Incident Alert AI dan riwayat perubahan status laporan.",
};

export default async function NotifikasiPPKSPage() {
  const session = await getServerSession(authOptions);
  const authCheck = await verifySatgasActor(session);

  if (!authCheck.ok) {
    redirect("/login?callbackUrl=/satgas-ppks/notifikasippks");
  }

  const statusChanges = await prisma.riwayatPenanganan.findMany({
    where: {
      statusLama: { not: null },
      statusBaru: { not: null },
    },
    orderBy: [{ createdAt: "desc" }, { idRiwayat: "desc" }],
    take: 50,
    select: {
      idRiwayat: true,
      statusLama: true,
      statusBaru: true,
      createdAt: true,
      laporanId: true,
      laporan: {
        select: {
          nomorKasus: true,
        },
      },
    },
  });

  const notifications: StatusChangeNotification[] = statusChanges.map(
    (change) => ({
      id: change.idRiwayat,
      laporanId: change.laporanId,
      nomorKasus: change.laporan.nomorKasus,
      statusLama: change.statusLama,
      statusBaru: change.statusBaru,
      createdAt: change.createdAt.toISOString(),
    }),
  );

  return (
    <SatgasFrame
      satgas={{
        name: authCheck.actor.name,
        initials: authCheck.actor.initials,
      }}
      jejak={[{ label: "Notifikasi" }]}
      judul="Notifikasi"
    >
      <section className="mb-6 rounded-2xl border border-[#e5edf2] bg-white px-6 py-6 shadow-sm sm:px-7">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#26998f]">
          NOTIFIKASI PPKS
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold leading-tight text-[#193652]">
              Notifikasi
            </h1>
            <p className="mt-2 max-w-2xl text-xs leading-6 text-slate-500">
              Notifikasi indikasi AI dan riwayat perubahan status laporan tersedia di sini.
            </p>
          </div>
          <span className="rounded-full bg-[#edf9f7] px-3 py-1.5 text-[10px] font-bold text-[#287c74]">
            {notifications.length} perubahan status
          </span>
        </div>
      </section>

      <AiNotifications />
      <h2 className="mb-3 text-base font-extrabold text-[#193652]">Riwayat perubahan status laporan</h2>
      <NotifPPKS notifications={notifications} />
    </SatgasFrame>
  );
}