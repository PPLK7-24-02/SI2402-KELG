import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";

import { authOptions } from "@/lib/auth";
import SatgasFrame from "../../components/SatgasFrame";
import DetailLaporanClient from "./components/DetailLaporanClient";
import { getAuditTrailByLaporanId } from "./audit-log";
import { getDetailKasusById, verifySatgasActor } from "./service";

export const runtime = "nodejs";

export const metadata = {
  title: "Detail Kasus | SAFE SPACE Satgas PPKS",
  description:
    "Halaman detail laporan kasus dan manajemen status penanganan oleh Satgas PPKS.",
};

export default async function DetailLaporanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const authCheck = await verifySatgasActor(session);

  if (!authCheck.ok) {
    const callbackUrl = encodeURIComponent(`/satgas-ppks/daftar-laporan/${id}`);
    redirect(`/login?callbackUrl=${callbackUrl}`);
  }

  const [result, auditResult] = await Promise.all([
    getDetailKasusById(id),
    getAuditTrailByLaporanId(id),
  ]);

  if (result.status === "NOT_FOUND") {
    notFound();
  }

  if (result.status === "ERROR") {
    return (
      <SatgasFrame
        satgas={{ name: authCheck.actor.name, initials: authCheck.actor.initials }}
        jejak={[
          { label: "Manajemen Laporan", href: "/satgas-ppks/daftar-laporan" },
          { label: "Detail Kasus" },
        ]}
        judul="Detail Kasus"
      >
        <div
          role="alert"
          className="rounded-2xl border border-[#fecaca] bg-[#fef2f2] p-6 text-sm text-[#991b1b]"
        >
          <p className="font-bold">Data detail laporan belum dapat dimuat.</p>
          <p className="mt-1 text-xs">
            Terjadi gangguan saat mengambil data dari database. Silakan muat ulang halaman.
          </p>
        </div>
      </SatgasFrame>
    );
  }

  return (
    <DetailLaporanClient
      kasus={result.data}
      satgas={authCheck.actor}
      auditActivities={auditResult.ok ? auditResult.activities : []}
      auditLoadError={!auditResult.ok}
    />
  );
}
