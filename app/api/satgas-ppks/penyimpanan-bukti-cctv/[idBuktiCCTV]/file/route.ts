import { readFile } from "node:fs/promises";
import path from "node:path";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getReportUploadDirectory } from "@/lib/report-files";
export const runtime = "nodejs";
const responseHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "private, no-store",
};

const videoTypes: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
};

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { success: false, message },
    { status, headers: responseHeaders }
  );
}

export async function GET(
  request: Request,
  context: { params: Promise<{ idBuktiCCTV: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return jsonError("Silakan masuk untuk mengakses cuplikan CCTV.", 401);
    }
    if (session.user.role !== "SATGAS") {
      return jsonError(
        "Hanya Satgas PPKS yang dapat mengakses cuplikan CCTV.",
        403
      );
    }

    const { idBuktiCCTV } = await context.params;
    if (!idBuktiCCTV || idBuktiCCTV.length > 30) {
      return jsonError("Identitas bukti CCTV tidak valid.", 400);
    }

    const bukti = await prisma.buktiCCTV.findUnique({
      where: { idBuktiCCTV },
      select: { fileUrl: true },
    });
    if (!bukti) return jsonError("Bukti CCTV tidak ditemukan.", 404);

    const match =
      /^private:\/\/([0-9a-f-]{36})\.(mp4|webm|mov)$/i.exec(bukti.fileUrl);
    if (!match) return jsonError("File cuplikan CCTV tidak ditemukan.", 404);

    const storedName = `${match[1]}.${match[2].toLowerCase()}`;
    const directory = getReportUploadDirectory();
    const filePath = path.resolve(directory, storedName);
    if (path.dirname(filePath) !== directory) {
      return jsonError("Referensi file cuplikan tidak valid.", 404);
    }

    let contents: Buffer;
    try {
      contents = await readFile(filePath);
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        error.code === "ENOENT"
      ) {
        return jsonError("File cuplikan CCTV tidak ditemukan.", 404);
      }
      throw error;
    }

    const extension = match[2].toLowerCase();
    const contentType = videoTypes[extension];
    const range = request.headers.get("range");
    let status = 200;
    let start = 0;
    let end = contents.length - 1;

    if (range) {
      const rangeMatch = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!rangeMatch || contents.length === 0) {
        return new Response(null, {
          status: 416,
          headers: {
            ...responseHeaders,
            "Content-Range": `bytes */${contents.length}`,
          },
        });
      }

      if (rangeMatch[1]) {
        start = Number(rangeMatch[1]);
        end = rangeMatch[2] ? Number(rangeMatch[2]) : end;
      } else {
        const suffixLength = Number(rangeMatch[2]);
        if (!suffixLength) {
          return new Response(null, {
            status: 416,
            headers: {
              ...responseHeaders,
              "Content-Range": `bytes */${contents.length}`,
            },
          });
        }
        start = Math.max(contents.length - suffixLength, 0);
      }

      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start < 0 ||
        end < start ||
        start >= contents.length
      ) {
        return new Response(null, {
          status: 416,
          headers: {
            ...responseHeaders,
            "Content-Range": `bytes */${contents.length}`,
          },
        });
      }

      end = Math.min(end, contents.length - 1);
      status = 206;
    }

    const body = contents.subarray(start, end + 1);
    return new Response(new Uint8Array(body), {
      status,
      headers: {
        ...responseHeaders,
        "Accept-Ranges": "bytes",
        "Content-Type": contentType,
        "Content-Length": String(body.length),
        "Content-Disposition": "inline",
        ...(status === 206
          ? {
              "Content-Range": `bytes ${start}-${end}/${contents.length}`,
            }
          : {}),
      },
    });
  } catch (error) {
    console.error("[PENYIMPANAN_BUKTI_CCTV] Gagal membaca file:", error);
    return jsonError("Cuplikan CCTV tidak dapat diakses.", 500);
  }
}