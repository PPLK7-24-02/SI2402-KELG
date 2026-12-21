import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@/app/generated/prisma/client";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIMESTAMP_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))?$/;

function isValidCalendarDate(year: number, month: number, day: number) {
  if (year < 1 || month < 1 || month > 12) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= daysInMonth[month - 1]; }

function parseRecordingDate(value: string) {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const [, yearValue, monthValue, dayValue] = match;
  const year = Number(yearValue);
  const month = Number(monthValue);
  const day = Number(dayValue);
  if (!isValidCalendarDate(year, month, day)) return null;
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return date; }

function parseTimestamp(value: string) {
  const match = TIMESTAMP_PATTERN.exec(value);
  if (!match) return null;
  const [, yearValue, monthValue, dayValue, hourValue, minuteValue, secondValue] =
    match;
  const year = Number(yearValue);
  const month = Number(monthValue);
  const day = Number(dayValue);
  const hour = Number(hourValue);
  const minute = Number(minuteValue);
  const second = Number(secondValue ?? "0");
  if (
    !isValidCalendarDate(year, month, day) ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }

  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/.test(value);
  const timestamp = new Date(hasTimezone ? value : `${value}Z`);
  return Number.isNaN(timestamp.getTime()) ? null : timestamp;
}

const recordingDateSchema = z
  .string()
  .refine((value) => parseRecordingDate(value) !== null, {
    message: "Tanggal rekaman harus menggunakan format YYYY-MM-DD yang valid.",
  });

const timestampSchema = z
  .string()
  .refine((value) => parseTimestamp(value) !== null, {
    message: "Timestamp harus menggunakan tanggal dan waktu ISO 8601 yang valid.",
  });

const createSchema = z
  .object({
    tanggalRekaman: recordingDateSchema,
    timestampMulai: timestampSchema,
    timestampAkhir: timestampSchema,
    cctvId: z.string().trim().min(1, "Referensi kamera wajib diisi.").max(30),
    nomorKasus: z
      .string()
      .trim()
      .min(1, "Nomor kasus wajib diisi.")
      .max(50),
    fileUrl: z.string().trim().min(1, "Referensi rekaman wajib diisi.").max(500),
    catatan: z.string().trim().max(10000).optional(),
  })
  .strict()
  .superRefine((data, context) => {
    const mulai = parseTimestamp(data.timestampMulai);
    const akhir = parseTimestamp(data.timestampAkhir);
    if (mulai && akhir && mulai >= akhir) {
      context.addIssue({
        code: "custom",
        path: ["timestampAkhir"],
        message: "Timestamp akhir harus lebih besar daripada timestamp awal.",
      });
    }

    for (const field of ["timestampMulai", "timestampAkhir"] as const) {
      if (
        DATE_PATTERN.exec(data.tanggalRekaman) &&
        data[field].slice(0, 10) !== data.tanggalRekaman
      ) {
        context.addIssue({
          code: "custom",
          path: [field],
          message: "Tanggal timestamp harus sama dengan tanggal rekaman.",
        });
      }
    }
  });

function jsonError(message: string, status: number, errors?: unknown) {
  return NextResponse.json(
    { success: false, message, ...(errors ? { errors } : {}) },
    { status, headers: { "Cache-Control": "private, no-store" } }
  );
}

function getValidationErrors(error: z.ZodError) {
  return error.issues.map((issue) => ({
    field: issue.path.join("."),
    message: issue.message,
  }));
}

async function requireSatgas() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return { response: jsonError("Silakan masuk terlebih dahulu.", 401) };
  }
  if (session.user.role !== "SATGAS") {
    return {
      response: jsonError("Hanya Satgas PPKS yang dapat mengelola bukti CCTV.", 403),
    };
  }

  return { authorized: true as const };
}

function handleDatabaseError(error: unknown, operation: string) {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2003"
  ) {
    return jsonError("Referensi kamera atau nomor kasus tidak valid.", 400);
  }

  console.error(`[PENANDAAN_REKAMAN_CCTV] ${operation}:`, error);
  return jsonError("Terjadi kesalahan saat memproses penandaan rekaman CCTV.", 500);
}

export async function GET(request: Request) {
  try {
    const access = await requireSatgas();
    if ("response" in access) return access.response;
    const url = new URL(request.url);
    const nomorKasusParam = url.searchParams.get("nomorKasus");
    const nomorKasus = nomorKasusParam?.trim();
    if (nomorKasusParam !== null && (!nomorKasus || nomorKasus.length > 50)) {
      return jsonError("Nomor kasus tidak valid.", 400);
    }

    if (nomorKasus) {
      const laporan = await prisma.laporan.findUnique({
        where: { nomorKasus },
        select: { idLaporan: true },
      });
      if (!laporan) return jsonError("Nomor kasus tidak ditemukan.", 404);
    }

    const data = await prisma.buktiCCTV.findMany({
      where: nomorKasus ? { laporan: { is: { nomorKasus } } } : undefined,
      orderBy: { timestampMulai: "asc" },
      include: {
        laporan: { select: { idLaporan: true, nomorKasus: true } },
        cctv: { select: { idCCTV: true, kodeKamera: true, posisi: true } },
      },
    });

    return NextResponse.json(
      { success: true, data },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return handleDatabaseError(error, "GET");
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireSatgas();
    if ("response" in access) return access.response;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Body request harus berupa JSON yang valid.", 400);
    }

    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        "Data penandaan rekaman CCTV tidak valid.",
        400,
        getValidationErrors(parsed.error)
      );
    }

    const { data: input } = parsed;
    const [tanggalRekaman, timestampMulai, timestampAkhir] = [
      parseRecordingDate(input.tanggalRekaman),
      parseTimestamp(input.timestampMulai),
      parseTimestamp(input.timestampAkhir),
    ];

    if (!tanggalRekaman || !timestampMulai || !timestampAkhir) {
      return jsonError("Tanggal dan timestamp rekaman tidak valid.", 400);
    }

    const [laporan, cctv] = await Promise.all([
      prisma.laporan.findUnique({
        where: { nomorKasus: input.nomorKasus },
        select: { idLaporan: true },
      }),
      prisma.cCTV.findUnique({
        where: { idCCTV: input.cctvId },
        select: { idCCTV: true },
      }),
    ]);

    if (!laporan) return jsonError("Nomor kasus tidak ditemukan.", 404);
    if (!cctv) return jsonError("Referensi kamera tidak ditemukan.", 404);
    const data = await prisma.buktiCCTV.create({
      data: {
        tanggalRekaman,
        timestampMulai,
        timestampAkhir,
        cctvId: cctv.idCCTV,
        laporanId: laporan.idLaporan,
        fileUrl: input.fileUrl,
        catatan: input.catatan,
      },
      include: {
        laporan: { select: { idLaporan: true, nomorKasus: true } },
        cctv: { select: { idCCTV: true, kodeKamera: true, posisi: true } },
      },
    });
    return NextResponse.json(
      { success: true, message: "Penandaan rekaman CCTV berhasil disimpan.", data },
      { status: 201, headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return handleDatabaseError(error, "POST");
  }
}