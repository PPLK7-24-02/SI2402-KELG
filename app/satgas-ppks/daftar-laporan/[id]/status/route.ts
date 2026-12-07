import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { updateKasusStatus, verifySatgasActor } from "../service";

export const runtime = "nodejs";

function reply(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) {
      return reply(403, {
        success: false,
        message: "Asal permintaan tidak diizinkan.",
      });
    }

    if (request.headers.get("sec-fetch-site") === "cross-site") {
      return reply(403, {
        success: false,
        message: "Permintaan lintas situs tidak diizinkan.",
      });
    }

    const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (contentType !== "application/json") {
      return reply(415, {
        success: false,
        message: "Gunakan format JSON untuk memperbarui status laporan.",
      });
    }

    const session = await getServerSession(authOptions);
    const authCheck = await verifySatgasActor(session);
    if (!authCheck.ok) {
      return reply(authCheck.status, {
        success: false,
        message: authCheck.message,
      });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return reply(400, {
        success: false,
        message: "Format data JSON tidak valid.",
      });
    }

    const { id } = await context.params;
    const result = await updateKasusStatus({
      idLaporan: id,
      actor: authCheck.actor,
      body,
    });

    if (!result.ok) {
      return reply(result.status, {
        success: false,
        message: result.message,
      });
    }

    return reply(200, {
      success: true,
      message: "Status laporan berhasil diperbarui.",
      data: result.data,
    });
  } catch (error) {
    console.error("[US-04 ROUTE_PATCH_STATUS] Unexpected error:", error);
    return reply(500, {
      success: false,
      message: "Terjadi kesalahan pada server saat memperbarui status.",
    });
  }
}
