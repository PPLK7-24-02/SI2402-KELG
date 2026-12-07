import { redirect } from "next/navigation";
import { CctvError, requireSatgas } from "./server";
import MonitoringClient from "./monitoring-client";

export const metadata = { title: "Monitoring CCTV | SAFE SPACE Satgas PPKS" };

export default async function MonitoringPage() {
  let account;
  try {
    account = await requireSatgas();
  } catch (error) {
    if (error instanceof CctvError) redirect("/login?callbackUrl=%2Fsatgas-ppks%2Fmonitoring-cctv");
    return <div role="alert" className="p-8 text-sm text-red-700">Akses CCTV belum dapat diverifikasi. Silakan muat ulang halaman.</div>;
  }
  return <MonitoringClient satgas={{
    name: account.nama,
    initials: account.nama.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase(),
  }} />;
}
