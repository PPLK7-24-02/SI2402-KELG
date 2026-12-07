import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export class CctvError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function requireSatgas() {
  const user = (await getServerSession(authOptions))?.user;
  if (!user?.id) throw new CctvError(401, "Silakan masuk kembali.");
  if (user.role !== "SATGAS") throw new CctvError(403, "Akses CCTV hanya untuk Satgas PPKS.");
  const account = await prisma.satgasPPKS.findUnique({
    where: { idSatgasPPKS: user.id },
    select: { idSatgasPPKS: true, nama: true },
  });
  if (!account) throw new CctvError(403, "Akun Satgas tidak tersedia.");
  return account;
}

export async function withSatgas(operation: () => Promise<unknown>) {
  try {
    await requireSatgas();
    return NextResponse.json({ success: true, data: await operation() }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      message: error instanceof CctvError ? error.message : "Data CCTV belum dapat dimuat. Silakan coba lagi.",
    }, {
      status: error instanceof CctvError ? error.status : 500,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
}
