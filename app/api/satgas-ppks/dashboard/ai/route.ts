
import prisma from "@/lib/prisma";

import { ApiError } from "@/lib/ai/contract";

import {
  withAiSatgas,
  alertSelect,
  shapeAlert,
} from "@/lib/ai/satgas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DAY_MS = 86_400_000;
const WIB_OFFSET = 7 * 60 * 60 * 1000;

function parseTanggalWib(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const timestamp = Date.parse(
    `${value}T00:00:00+07:00`
  );

  if (!Number.isFinite(timestamp)) {
    return null;
  }

  const tanggal = new Date(
    timestamp + WIB_OFFSET
  ).toISOString().slice(0, 10);

  if (tanggal !== value) {
    return null;
  }

  return new Date(timestamp);
}

export function GET(request: Request) {
  return withAiSatgas(async () => {
    const params = new URL(request.url).searchParams;

    const dariRaw = params.get("dari");
    const sampaiRaw = params.get("sampai");

    const dari = parseTanggalWib(dariRaw);
    const sampai = parseTanggalWib(sampaiRaw);

    if (!dari || !sampai || dari > sampai) {
      throw new ApiError(400, "INVALID_PERIOD");
    }

    const akhirEksklusif = new Date(
      sampai.getTime() + DAY_MS
    );

    if (
      akhirEksklusif.getTime() - dari.getTime() >
      366 * 5 * DAY_MS
    ) {
      throw new ApiError(400, "PERIOD_TOO_LONG");
    }

    const where = {
      deteksiAI: {
        waktuDeteksi: {
          gte: dari,
          lt: akhirEksklusif,
        },
      },
    };

    return prisma.$transaction(async (tx) => {
      const grouped =
        await tx.incidentAlert.groupBy({
          by: ["statusVerifikasi"],
          where,
          _count: {
            _all: true,
          },
        });

      const pending =
        grouped.find(
          (row) => row.statusVerifikasi === "PENDING"
        )?._count._all ?? 0;

      const terverifikasi =
        grouped.find(
          (row) =>
            row.statusVerifikasi === "TERVERIFIKASI"
        )?._count._all ?? 0;

      const ditolak =
        grouped.find(
          (row) => row.statusVerifikasi === "DITOLAK"
        )?._count._all ?? 0;

      const total = grouped.reduce(
        (sum, row) => sum + row._count._all,
        0
      );

      const rows =
        await tx.incidentAlert.findMany({
          where,
          orderBy: [
            { createdAt: "desc" },
            { idIncident: "desc" },
          ],
          take: 5,
          select: alertSelect,
        });

      const observations = rows.length
        ? await tx.aiIngestReceipt.groupBy({
            by: ["incidentId"],
            where: {
              incidentId: {
                in: rows.map(
                  (row) => row.idIncident
                ),
              },
            },
            _count: {
              _all: true,
            },
          })
        : [];

      const observationCounts = new Map(
        observations.map((row) => [
          row.incidentId,
          row._count._all,
        ])
      );

      return {
        periode: {
          dari: dariRaw,
          sampai: sampaiRaw,
        },

        ringkasan: {
          total,
          pending,
          terverifikasi,
          ditolak,
        },

        alerts: rows.map((row) =>
          shapeAlert(
            row,
            observationCounts.get(
              row.idIncident
            ) ?? 1
          )
        ),

        diperbaruiPada: new Date().toISOString(),
      };
    });
  });
}
