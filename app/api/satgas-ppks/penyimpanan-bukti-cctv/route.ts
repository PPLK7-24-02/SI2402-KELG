import path from "node:path";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { Prisma } from "@/app/generated/prisma/client";
import { authOptions } from "@/lib/auth";
import { getReportUploadDirectory, MAX_REPORT_FILE_SIZE, normalizeEmergencyMediaType, removeNewEmergencyMedia, saveEmergencyMedia, validEmergencyMedia,
} from "@/lib/report-files";
import prisma from "@/lib/prisma";
export const runtime = "nodejs";

const responseHeaders = { "Cache-Control": "private, no-store" };
const MAX_MULTIPART_SIZE = MAX_REPORT_FILE_SIZE + 1024 * 1024;
const buktiInclude = {
  laporan: {
    select: { idLaporan: true, nomorKasus: true, waktuKejadian: true },
  },
  cctv: {
    select: {
      idCCTV: true,
      kodeKamera: true,
      posisi: true,
      lokasi: { select: { idLokasi: true, namaGedung: true, area: true } },
    },
  },
} as const;

class UploadError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

function jsonError(message: string, status: number, errors?: unknown) {
  return NextResponse.json(
    { success: false, message, ...(errors ? { errors } : {}) },
    { status, headers: responseHeaders }
  );
}

async function requireSatgas() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return { response: jsonError("Silakan masuk terlebih dahulu.", 401) };
  }
  if (session.user.role !== "SATGAS") {
    return {
      response: jsonError(
        "Hanya Satgas PPKS yang dapat mengelola bukti CCTV.",
        403
      ),
    };
  }
  return { authorized: true as const };
}

function isPrivateVideoFileUrl(fileUrl: string) {
  return /^private:\/\/[0-9a-f-]{36}\.(mp4|webm|mov)$/i.test(fileUrl);
}

function getFileAccessUrl(idBuktiCCTV: string, fileUrl: string) {
  return isPrivateVideoFileUrl(fileUrl)
    ? `/api/satgas-ppks/penyimpanan-bukti-cctv/${encodeURIComponent(idBuktiCCTV)}/file`
    : null;
}

function serializeBukti<T extends { idBuktiCCTV: string; fileUrl: string }>(
  bukti: T
) {
  return {
    ...bukti,
    fileUrl: getFileAccessUrl(bukti.idBuktiCCTV, bukti.fileUrl),
  };
}

async function readMultipart(request: Request) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_SIZE) {
    throw new UploadError(413, "Ukuran upload melebihi batas 20 MiB.");
  }

  const reader = request.body?.getReader();
  if (!reader) throw new UploadError(400, "File cuplikan tidak tersedia.");

  let size = 0;
  let exceededLimit = false;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const next = await reader.read();
        if (next.done) {
          controller.close();
          reader.releaseLock();
          return;
        }

        size += next.value.byteLength;
        if (size > MAX_MULTIPART_SIZE) {
          exceededLimit = true;
          await reader.cancel();
          controller.error(new UploadError(413, "Ukuran upload melebihi batas 20 MiB."));
          return;
        }
        controller.enqueue(next.value);
      } catch (error) {
        controller.error(error);
      }
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });

  try {
    return await new Response(stream, {
      headers: {
        "Content-Type": request.headers.get("content-type") ?? "",
      },
    }).formData();
  } catch (error) {
    if (error instanceof UploadError) throw error;
    if (exceededLimit) {
      throw new UploadError(413, "Ukuran upload melebihi batas 20 MiB.");
    }
    throw new UploadError(400, "Formulir upload cuplikan tidak valid.");
  }
}

function handleDatabaseError(error: unknown, operation: string) {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2025"
  ) {
    return jsonError("Penandaan CCTV tidak ditemukan.", 404);
  }

  console.error(`[PENYIMPANAN_BUKTI_CCTV] ${operation}:`, error);
  return jsonError(
    "Terjadi kesalahan saat memproses penyimpanan bukti CCTV.",
    500
  );
}

async function removeUnreferencedFile(fileUrl: string, idBuktiCCTV: string) {
  if (!isPrivateVideoFileUrl(fileUrl)) return;
  const references = await prisma.buktiCCTV.count({
    where: { fileUrl, idBuktiCCTV: { not: idBuktiCCTV } },
  });
  if (references > 0) return;
  const storedName = fileUrl.slice("private://".length);
  await removeNewEmergencyMedia(
    path.join(getReportUploadDirectory(), storedName)
  );
}

export async function GET(request: Request) {
  try {
    const access = await requireSatgas();
    if ("response" in access) return access.response;
    const url = new URL(request.url);
    const nomorKasusValues = url.searchParams.getAll("nomorKasus");
    const idBuktiValues = url.searchParams.getAll("idBuktiCCTV");
    if (nomorKasusValues.length > 1 || idBuktiValues.length > 1) {
      return jsonError("Parameter pencarian tidak valid.", 400);
    }
    const nomorKasusParam = nomorKasusValues[0];
    const idBuktiParam = idBuktiValues[0];
    const nomorKasus = nomorKasusParam?.trim();
    const idBuktiCCTV = idBuktiParam?.trim();
    if (
      (nomorKasusParam !== undefined &&
        (!nomorKasus || nomorKasus.length > 50)) ||
      (idBuktiParam !== undefined &&
        (!idBuktiCCTV || idBuktiCCTV.length > 30))
    ) {
      return jsonError("Nomor kasus atau identitas bukti tidak valid.", 400);
    }
    if (nomorKasus) {
      const laporan = await prisma.laporan.findUnique({
        where: { nomorKasus },
        select: { idLaporan: true },
      });
      if (!laporan) return jsonError("Nomor kasus tidak ditemukan.", 404);
    }
    const data = await prisma.buktiCCTV.findMany({
      where: {
        ...(idBuktiCCTV ? { idBuktiCCTV } : {}),
        ...(nomorKasus ? { laporan: { is: { nomorKasus } } } : {}),
      },
      orderBy: { timestampMulai: "asc" },
      include: buktiInclude,
    });
    if (idBuktiCCTV && data.length === 0) {
      return jsonError("Bukti CCTV tidak ditemukan.", 404);
    }
    return NextResponse.json(
      { success: true, data: data.map(serializeBukti) },
      { headers: responseHeaders }
    );
  } catch (error) {
    return handleDatabaseError(error, "GET");
  }
}

export async function POST(request: Request) {
  let saved: Awaited<ReturnType<typeof saveEmergencyMedia>> | undefined;
  let idBuktiCCTV = "";
  let updateAttempted = false;
  try {
    const access = await requireSatgas();
    if ("response" in access) return access.response;
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) {
      return jsonError("Gunakan formulir multipart untuk mengunggah cuplikan.", 415);
    }
    const form = await readMultipart(request);
    const ids = form.getAll("idBuktiCCTV");
    const files = form.getAll("file");
    if (
      ids.length !== 1 ||
      typeof ids[0] !== "string" ||
      files.length !== 1 ||
      !(files[0] instanceof File) ||
      [...form.keys()].some((key) => key !== "idBuktiCCTV" && key !== "file")
    ) {
      throw new UploadError(
        400,
        "Kirim satu idBuktiCCTV dan satu file cuplikan."
      );
    }

    idBuktiCCTV = ids[0].trim();
    const file = files[0];
    if (!idBuktiCCTV || idBuktiCCTV.length > 30) {
      throw new UploadError(400, "Identitas penandaan CCTV tidak valid.");
    }

    const buktiSebelum = await prisma.buktiCCTV.findUnique({
      where: { idBuktiCCTV },
      select: {
        idBuktiCCTV: true,
        fileUrl: true,
      },
    });
    if (!buktiSebelum) {
      throw new UploadError(404, "Penandaan CCTV tidak ditemukan.");
    }

    const mediaType = normalizeEmergencyMediaType(file.type);
    if (
      !mediaType ||
      !mediaType.startsWith("video/") ||
      file.size === 0 ||
      file.size > MAX_REPORT_FILE_SIZE
    ) {
      throw new UploadError(
        400,
        "Cuplikan harus berupa MP4, WEBM, atau MOV dengan ukuran maksimal 20 MiB."
      );
    }

    let bytes: Buffer;
    try {
      bytes = Buffer.from(await file.arrayBuffer());
    } catch {
      throw new UploadError(400, "File cuplikan tidak dapat dibaca.");
    }
    if (!validEmergencyMedia(bytes, mediaType)) {
      throw new UploadError(400, "Isi file tidak sesuai format video.");
    }
    try {
      saved = await saveEmergencyMedia(bytes, mediaType);
    } catch (error) {
      console.error("[PENYIMPANAN_BUKTI_CCTV] Gagal menyimpan file:", error);
      throw new UploadError(503, "Cuplikan CCTV gagal disimpan.");
    }

    updateAttempted = true;
    try {
      const data = await prisma.buktiCCTV.update({
        where: { idBuktiCCTV },
        data: { fileUrl: saved.fileUrl },
        include: buktiInclude,
      });
      try {
        await removeUnreferencedFile(buktiSebelum.fileUrl, idBuktiCCTV);
      } catch (error) {
        console.error(
          "[PENYIMPANAN_BUKTI_CCTV] Gagal membersihkan file lama:",
          error
        );
      }

      return NextResponse.json(
        {
          success: true,
          message: "Cuplikan CCTV berhasil disimpan.",
          data: serializeBukti(data),
        },
        { headers: responseHeaders }
      );
    } catch (error) {
      if (error instanceof UploadError) throw error;

      let current: { fileUrl: string } | null;
      try {
        current = await prisma.buktiCCTV.findUnique({
          where: { idBuktiCCTV },
          select: { fileUrl: true },
        });
      } catch (verificationError) {
        console.error(
          "[PENYIMPANAN_BUKTI_CCTV] Hasil penyimpanan belum dapat diverifikasi:",
          verificationError
        );
        return jsonError(
          "Hasil upload belum dapat dipastikan. Periksa bukti CCTV sebelum mencoba kembali.",
          503
        );
      }

      if (current?.fileUrl === saved.fileUrl) {
        const confirmed = await prisma.buktiCCTV.findUnique({
          where: { idBuktiCCTV },
          include: buktiInclude,
        });
        if (confirmed) {
          return NextResponse.json(
            {
              success: true,
              message: "Cuplikan CCTV berhasil disimpan.",
              data: serializeBukti(confirmed),
            },
            { headers: responseHeaders }
          );
        }
      }
      await removeNewEmergencyMedia(saved.savedPath).catch((cleanupError) => {
        console.error(
          "[PENYIMPANAN_BUKTI_CCTV] Gagal membersihkan file upload:",
          cleanupError
        );
      });
      saved = undefined;
      throw error;
    }
  } catch (error) {
    if (error instanceof UploadError) {
      if (saved && !updateAttempted) {
        await removeNewEmergencyMedia(saved.savedPath).catch((cleanupError) => {
          console.error(
            "[PENYIMPANAN_BUKTI_CCTV] Gagal membersihkan file upload:",
            cleanupError
          );
        });
      }
      return jsonError(error.message, error.status);
    }

    if (saved && !updateAttempted) {
      await removeNewEmergencyMedia(saved.savedPath).catch((cleanupError) => {
        console.error(
          "[PENYIMPANAN_BUKTI_CCTV] Gagal membersihkan file upload:",
          cleanupError
        );
      });
    }
    return handleDatabaseError(error, "POST");
  }
}