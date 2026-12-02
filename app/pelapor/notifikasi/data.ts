import prisma from "@/lib/prisma";
import { sortNotifications, type NotificationItem } from "./notifikasi";

export async function loadNotifications(
  userId: string,
): Promise<NotificationItem[]> {
  const reports = await prisma.laporan.findMany({
    where: { pelaporId: userId },
    select: {
      idLaporan: true,
      nomorKasus: true,
      createdAt: true,
      riwayatPenanganan: {
        orderBy: { createdAt: "asc" },
        select: {
          idRiwayat: true,
          statusLama: true,
          statusBaru: true,
          createdAt: true,
        },
      },
    },
  });

  const items = reports.flatMap((report) => {
    const created: NotificationItem = {
      id: `created-${report.idLaporan}`,
      type: "created",
      caseId: report.nomorKasus,
      createdAt: report.createdAt.toISOString(),
    };

    const statusChanges: NotificationItem[] = report.riwayatPenanganan
      .filter(
        (history) =>
          history.statusBaru !== null &&
          history.statusBaru !== history.statusLama &&
          !(history.statusBaru === "DITERIMA" && history.statusLama === null),
      )
      .map((history) => ({
        id: `status-${history.idRiwayat}`,
        type: "status",
        caseId: report.nomorKasus,
        status: history.statusBaru ?? undefined,
        createdAt: history.createdAt.toISOString(),
      }));

    return [created, ...statusChanges];
  });

  return sortNotifications(items);
}
