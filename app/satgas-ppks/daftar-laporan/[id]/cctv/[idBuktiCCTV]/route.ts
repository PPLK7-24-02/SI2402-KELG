import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { streamPrivateCctvFile } from "../../cctv-media";
import { verifySatgasActor } from "../../service";

export const runtime = "nodejs";

function errorResponse(status: number, message: string, head: boolean) {
  if (head) {
    return new Response(null, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
  return NextResponse.json(
    { success: false, message },
    { status, headers: { "Cache-Control": "private, no-store" } }
  );
}

async function handleCctvVideoRequest(
  request: Request,
  context: { params: Promise<{ id: string; idBuktiCCTV: string }> },
  head: boolean
) {
  try {
    const session = await getServerSession(authOptions);
    const authCheck = await verifySatgasActor(session);
    if (!authCheck.ok) {
      return errorResponse(authCheck.status, authCheck.message, head);
    }

    const { id, idBuktiCCTV } = await context.params;
    const cleanLaporanId = id.trim();
    const cleanBuktiId = idBuktiCCTV.trim();

    if (
      !cleanLaporanId ||
      cleanLaporanId.length > 30 ||
      !cleanBuktiId ||
      cleanBuktiId.length > 30
    ) {
      return errorResponse(404, "Bukti CCTV tidak ditemukan.", head);
    }

    const bukti = await prisma.buktiCCTV.findFirst({
      where: {
        idBuktiCCTV: cleanBuktiId,
        laporanId: cleanLaporanId,
      },
      select: {
        idBuktiCCTV: true,
        fileUrl: true,
      },
    });

    if (!bukti) {
      return errorResponse(404, "Bukti CCTV pada kasus ini tidak ditemukan.", head);
    }

    const streamed = await streamPrivateCctvFile(
      bukti.fileUrl,
      request.headers.get("range"),
      head
    );

    if (!streamed) {
      return errorResponse(
        404,
        "File video bukti CCTV belum tersedia di penyimpanan.",
        head
      );
    }

    return streamed;
  } catch (error) {
    console.error("[US-04 CCTV_VIDEO] Gagal memutar bukti CCTV:", error);
    return errorResponse(500, "Terjadi kesalahan saat memuat video bukti CCTV.", head);
  }
}

export function GET(
  request: Request,
  context: { params: Promise<{ id: string; idBuktiCCTV: string }> }
) {
  return handleCctvVideoRequest(request, context, false);
}

export function HEAD(
  request: Request,
  context: { params: Promise<{ id: string; idBuktiCCTV: string }> }
) {
  return handleCctvVideoRequest(request, context, true);
}
