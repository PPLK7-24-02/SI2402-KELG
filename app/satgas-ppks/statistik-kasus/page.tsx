import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { authOptions } from "@/lib/auth";
import StatistikKasus from "./components/StatistikKasus";

export const metadata = {
  title: "Statistik Kasus | SAFE SPACE Satgas PPKS",
  description:
    "Analisis tren kasus, perbandingan antar-periode, dan rekapitulasi penanganan kasus.",
};

export default async function StatistikKasusPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id || session.user.role !== "SATGAS") {
    redirect("/login?callbackUrl=/satgas-ppks/statistik-kasus");
  }

  const name = session.user.name ?? "Satgas PPKS";
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return <StatistikKasus satgas={{ name, initials }} />;
}
