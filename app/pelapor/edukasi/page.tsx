import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { authOptions } from "@/lib/auth";
import { PelaporHeader } from "../components/DashboardPengguna";
import SidebarPelapor from "../components/SidebarPelapor";
import { loadNotifications } from "../notifikasi/data";
import type { NotificationItem } from "../notifikasi/notifikasi";
import {
  getPublishedEducationMaterial,
  getPublishedEducationMaterials,
  type EducationMaterial,
} from "./edukasi";

export const metadata = {
  title: "Edukasi | SAFE SPACE",
  description: "Materi edukasi mengenai kekerasan seksual dan perlindungan korban.",
};

export const dynamic = "force-dynamic";

function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: "bell" | "chevron" | "search" | "shield" | "user" | "alert" | "document" | "arrow";
  className?: string;
}) {
  const paths: Record<typeof name, ReactNode> = {
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></>,
    alert: <><circle cx="12" cy="12" r="9" /><path d="M12 8v4m0 4h.01" /></>,
    document: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h8" /></>,
    arrow: <><path d="M5 12h14" /><path d="m14 7 5 5-5 5" /></>,
  };

  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  );
}

const accentStyles: Record<EducationMaterial["accent"], { icon: string; category: string; line: string }> = {
  blue: { icon: "bg-[#edf7ff] text-[#2b78bd]", category: "bg-[#edf7fb] text-[#2784a3]", line: "bg-[#dbeafd]" },
  violet: { icon: "bg-[#f4efff] text-[#7b66cb]", category: "bg-[#f1efff] text-[#6e63bd]", line: "bg-[#ede8fb]" },
  cyan: { icon: "bg-[#edf8fa] text-[#3a91a0]", category: "bg-[#edf7f5] text-[#278b83]", line: "bg-[#dff2f1]" },
  orange: { icon: "bg-[#fff4ea] text-[#ed7a35]", category: "bg-[#fff1e8] text-[#d26e38]", line: "bg-[#ffeadb]" },
  green: { icon: "bg-[#edf8f0] text-[#4c9f62]", category: "bg-[#edf7ea] text-[#4c8a55]", line: "bg-[#ddf2df]" },
};

export default async function EducationPage({
  searchParams,
}: {
  searchParams: Promise<{ materi?: string | string[] }>;
}) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id || session.user.role !== "PELAPOR") {
    redirect("/login?callbackUrl=/pelapor/edukasi");
  }

  const query = await searchParams;
  const materialId =
    typeof query.materi === "string" ? query.materi : null;
  const educationMaterials = await getPublishedEducationMaterials();
  const selectedMaterial =
    materialId && materialId.length <= 30
      ? await getPublishedEducationMaterial(materialId)
      : null;

  const notifications = await loadNotifications(session.user.id);

  async function fetchNotifications(): Promise<NotificationItem[]> {
    "use server";

    const currentSession = await getServerSession(authOptions);
    if (!currentSession?.user?.id || currentSession.user.role !== "PELAPOR") {
      return [];
    }

    return loadNotifications(currentSession.user.id);
  }

  const userType = session.user.jenisPengguna === "MAHASISWA"
    ? "Mahasiswa"
    : session.user.jenisPengguna === "DOSEN"
      ? "Dosen"
      : session.user.jenisPengguna === "STAFF"
        ? "Staf"
        : "Pelapor";

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-[#f4f7fa] text-[#193652]">
      <SidebarPelapor emergencyReport={{ path: "/pelapor/emergency-report" }} />

      <main className="min-w-0 flex-1">
        <PelaporHeader
          title="Edukasi"
          name={session.user.name}
          userType={userType}
          notificationCount={notifications.length}
          notificationReaderId={session.user.id}
          initialNotifications={notifications}
          fetchNotifications={fetchNotifications}
        />

        <div className="mx-auto w-full max-w-[1500px] px-5 pb-12 pt-7 sm:px-8 sm:pt-8 lg:px-9">
          <section className="mb-7 rounded-md border border-[#dfe7ed] bg-white px-6 py-6 sm:px-7">
            <div className="flex items-start justify-between gap-5">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#26998f]">PUSAT INFORMASI</p>
                <h1 className="mt-2 text-[25px] font-extrabold leading-tight text-[#193652]">Edukasi</h1>
                <p className="mt-2 max-w-2xl text-[12px] leading-6 text-slate-500">
                  Temukan informasi mengenai kekerasan seksual, pencegahan, hak korban, dan langkah pelaporan melalui SAFE SPACE.
                </p>
              </div>
              <div className="hidden shrink-0 items-center gap-2 rounded-md border border-[#e1ecee] bg-white px-3 py-2 text-[10px] font-bold text-[#257c74] shadow-sm sm:flex">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#dff4ef] text-sm">✓</span>
                Materi edukasi terpublikasi
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2.5 rounded-md bg-[#edf9f7] px-3 py-3">
              <Icon name="shield" className="mt-0.5 h-4 w-4 shrink-0 text-[#2c9a90]" />
              <p className="text-[10px] leading-5 text-slate-600">
                <span className="font-bold text-[#253d51]">Edukasi dengan aman dan tanpa menghakimi</span>
                <br />
                Bacalah materi ini sesuai kebutuhan dan pilih untuk melanjutkan identitas setelah merasa lebih aman atau jika berkenan.
              </p>
            </div>
          </section>

          {materialId && (
            <section className="mb-6 rounded-md border border-[#dfe7ed] bg-white p-5 sm:p-7">
              {selectedMaterial ? (
                <>
                  <Link
                    href="/pelapor/edukasi"
                    className="inline-flex items-center gap-2 text-[10px] font-bold text-[#317f78]"
                  >
                    <span aria-hidden="true">←</span>
                    Kembali ke daftar materi
                  </Link>
                  <div className="mt-5">
                    <span className="inline-flex rounded px-2 py-1 text-[8px] font-extrabold tracking-[0.06em] text-[#2784a3] bg-[#edf7fb]">
                      {selectedMaterial.category}
                    </span>
                    <h2 className="mt-3 text-[22px] font-extrabold text-[#193652]">
                      {selectedMaterial.title}
                    </h2>
                  </div>
                  <p className="mt-5 whitespace-pre-wrap break-words text-[12px] leading-7 text-slate-600">
                    {selectedMaterial.content}
                  </p>

                  {selectedMaterial.mediaUrl && (
                    <div className="mt-6 rounded-md border border-[#dfe7ed] bg-[#fbfdff] p-4">
                      <p className="text-[11px] font-bold text-[#193652]">Media Pendukung</p>
                      <Link
                        href={selectedMaterial.mediaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex rounded-md bg-[#edf8f7] px-4 py-2.5 text-[10px] font-bold text-[#287c74]"
                      >
                        Buka gambar atau dokumen pendukung
                      </Link>
                    </div>
                  )}

                  <div className="mt-6 flex flex-wrap gap-3 border-t border-[#edf1f4] pt-5">
                    <Link
                      href="/pelapor/buat-laporan"
                      className="inline-flex items-center justify-center rounded-md bg-[#107b73] px-4 py-2.5 text-[10px] font-bold text-white"
                    >
                      Buat Laporan
                    </Link>
                    <Link
                      href="/pelapor/emergency-report"
                      className="inline-flex items-center justify-center rounded-md border border-[#edb8bc] bg-white px-4 py-2.5 text-[10px] font-bold text-[#c83238]"
                    >
                      Emergency Report
                    </Link>
                  </div>
                </>
              ) : (
                <div className="py-8 text-center">
                  <p className="text-sm font-bold text-[#193652]">Materi tidak ditemukan atau belum dipublikasikan</p>
                  <Link href="/pelapor/edukasi" className="mt-4 inline-block text-[10px] font-bold text-[#317f78]">
                    Kembali ke daftar materi
                  </Link>
                </div>
              )}
            </section>
          )}

          {!materialId && (
          <section>
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-[14px] font-extrabold text-[#193652]">Materi Edukasi</h2>
                <p className="mt-1 text-[10px] text-slate-500">Pilih materi untuk membuka informasi selengkapnya.</p>
              </div>
              <button type="button" className="rounded-md border border-[#dde5ec] bg-white px-3 py-2 text-[9px] font-bold text-slate-600 shadow-sm">
                Semua materi
              </button>
            </div>

            {educationMaterials.length === 0 ? (
              <div className="rounded-md border border-[#e0e7ed] bg-white px-5 py-12 text-center">
                <p className="text-sm font-bold text-[#193652]">Belum ada materi yang dipublikasikan</p>
                <p className="mt-2 text-[10px] text-slate-500">
                  Materi dari Manajemen Edukasi PPKS akan tampil setelah berstatus Dipublikasikan.
                </p>
              </div>
            ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {educationMaterials.map((material) => {
                const style = accentStyles[material.accent];
                return (
                  <article id={material.id} key={material.id} className="relative min-h-[210px] overflow-hidden rounded-md border border-[#e0e7ed] bg-white p-5 shadow-[0_2px_8px_rgba(25,54,82,0.04)]">
                    <span className={`absolute right-5 top-5 h-14 w-14 rounded-bl-full ${style.line}`} />
                    <span className="absolute right-5 top-5 flex h-11 w-11 items-end justify-end rounded-full bg-white/75 pb-1 pr-1 text-[9px] font-extrabold text-slate-400">
                      {material.number}
                    </span>

                    <div className={`relative flex h-11 w-11 items-center justify-center rounded-md ${style.icon}`}>
                      <Icon name={material.icon} className="h-5 w-5" />
                    </div>

                    <div className="mt-5">
                      <span className={`inline-flex rounded px-2 py-1 text-[8px] font-extrabold tracking-[0.06em] ${style.category}`}>
                        {material.category}
                      </span>
                      <h3 className="mt-3 min-h-10 text-[12px] font-extrabold leading-5 text-[#193652]">{material.title}</h3>
                      <p className="mt-2 min-h-[44px] text-[10px] leading-5 text-slate-500">{material.description}</p>
                    </div>

                    <Link
                      href={`/pelapor/edukasi?materi=${encodeURIComponent(material.id)}`}
                      className="mt-4 flex h-9 items-center justify-center gap-2 rounded-md border border-[#e2e8ed] bg-white text-[9px] font-bold text-[#317f78] transition hover:border-[#86c9c2] hover:bg-[#f5fbfa]"
                    >
                      Baca Materi
                      <Icon name="arrow" className="h-3.5 w-3.5" />
                    </Link>
                  </article>
                );
              })}
            </div>
            )}
          </section>
          )}
        </div>
      </main>
    </div>
  );
}