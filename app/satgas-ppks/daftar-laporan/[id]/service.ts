import prisma from "@/lib/prisma";
import { parseCctvClipUrl, resolvePrivateCctvFilePath } from "./cctv-media";
import type {
  DetailKasusDTO,
  JenisLaporanValue,
  JenisPenggunaValue,
  PeranPihakValue,
  RiwayatStatusDTO,
  SatgasActorInfo,
  StatusLaporanValue,
  TingkatUrgensiValue,
} from "./components/types";
import {
  maskPelaporByPrivacy,
  resolveSatgasInitials,
  validateStatusUpdatePayload,
} from "./constants";

export type SessionLike = {
  user?: {
    id?: string | null;
    name?: string | null;
    email?: string | null;
    role?: string | null;
  } | null;
} | null;

export interface RawDetailKasusRow {
  idLaporan: string;
  nomorKasus: string;
  jenis: string;
  kronologi: string;
  keteranganTambahan: string | null;
  waktuKejadian: Date;
  detailLokasi: string;
  isAnonim: boolean;
  tingkatUrgensi: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  kategori: {
    idKategori: string;
    nama: string;
    deskripsi: string;
  };
  lokasi: {
    idLokasi: string;
    namaGedung: string;
    area: string;
  };
  pelapor: {
    nama: string;
    jenisPengguna: string;
    nimNip: string;
    email: string;
    noHp: string;
  };
  pihakTerlibat: Array<{
    idPihak: string;
    nama: string;
    peran: string;
    keterangan: string | null;
  }>;
  buktiLaporan: Array<{
    idBukti: string;
    namaFile: string;
    tipeFile: string;
    uploadAt: Date;
  }>;
  buktiCCTV: Array<{
    idBuktiCCTV: string;
    tanggalRekaman: Date;
    timestampMulai: Date;
    timestampAkhir: Date;
    fileUrl?: string | null;
    catatan: string | null;
    cctv: {
      kodeKamera: string;
      posisi: string;
    };
  }>;
  riwayatPenanganan: Array<{
    idRiwayat: string;
    jenisAktivitas: string;
    statusLama: string | null;
    statusBaru: string | null;
    catatan: string | null;
    createdAt: Date;
    satgasId: string;
    satgas: {
      nama: string;
    };
  }>;
}

export async function verifySatgasActor(
  session: SessionLike,
  db = prisma
): Promise<
  | { ok: true; actor: SatgasActorInfo }
  | { ok: false; status: 401 | 403; message: string }
> {
  if (!session?.user?.id) {
    return {
      ok: false,
      status: 401,
      message: "Sesi berakhir. Silakan login terlebih dahulu.",
    };
  }

  if (session.user.role !== "SATGAS") {
    return {
      ok: false,
      status: 403,
      message: "Akses ditolak. Hanya petugas Satgas PPKS yang berwenang.",
    };
  }

  const account = await db.satgasPPKS.findUnique({
    where: { idSatgasPPKS: session.user.id },
    select: {
      idSatgasPPKS: true,
      nama: true,
      email: true,
    },
  });

  if (!account) {
    return {
      ok: false,
      status: 403,
      message: "Akun petugas Satgas PPKS tidak terdaftar atau tidak aktif.",
    };
  }

  return {
    ok: true,
    actor: {
      idSatgasPPKS: account.idSatgasPPKS,
      name: account.nama,
      email: account.email,
      initials: resolveSatgasInitials(account.nama),
    },
  };
}

export function shapeDetailKasus(
  raw: RawDetailKasusRow,
  cctvAvailability?: ReadonlyMap<string, boolean>
): DetailKasusDTO {
  return {
    idLaporan: raw.idLaporan,
    nomorKasus: raw.nomorKasus,
    jenis: raw.jenis as JenisLaporanValue,
    kronologi: raw.kronologi,
    keteranganTambahan: raw.keteranganTambahan,
    waktuKejadian: raw.waktuKejadian.toISOString(),
    detailLokasi: raw.detailLokasi,
    isAnonim: raw.isAnonim,
    tingkatUrgensi: raw.tingkatUrgensi as TingkatUrgensiValue,
    status: raw.status as StatusLaporanValue,
    createdAt: raw.createdAt.toISOString(),
    updatedAt: raw.updatedAt.toISOString(),
    kategori: raw.kategori,
    lokasi: raw.lokasi,
    // AC-01.5: penyamaran identitas pelapor dilakukan di server sebelum dikirim ke client
    pelapor: maskPelaporByPrivacy(raw.isAnonim, {
      nama: raw.pelapor.nama,
      jenisPengguna: raw.pelapor.jenisPengguna as JenisPenggunaValue,
      nimNip: raw.pelapor.nimNip,
      email: raw.pelapor.email,
      noHp: raw.pelapor.noHp,
    }),
    pihakTerlibat: raw.pihakTerlibat.map((p) => ({
      idPihak: p.idPihak,
      nama: p.nama,
      peran: p.peran as PeranPihakValue,
      keterangan: p.keterangan,
    })),
    buktiLaporan: raw.buktiLaporan.map((b) => ({
      idBukti: b.idBukti,
      namaFile: b.namaFile,
      tipeFile: b.tipeFile,
      uploadAt: b.uploadAt.toISOString(),
    })),
    buktiCCTV: raw.buktiCCTV.map((c) => {
      const parsedClip = parseCctvClipUrl(c.fileUrl);
      let videoTersedia = false;
      let videoUrl: string | null = null;

      if (parsedClip.kind === "direct") {
        videoTersedia = true;
        videoUrl = parsedClip.url;
      } else if (parsedClip.kind === "private") {
        const available = cctvAvailability ? Boolean(cctvAvailability.get(c.idBuktiCCTV)) : true;
        if (available) {
          videoTersedia = true;
          videoUrl = `/satgas-ppks/daftar-laporan/${encodeURIComponent(raw.idLaporan)}/cctv/${encodeURIComponent(c.idBuktiCCTV)}`;
        }
      }

      return {
        idBuktiCCTV: c.idBuktiCCTV,
        tanggalRekaman: c.tanggalRekaman.toISOString(),
        timestampMulai: c.timestampMulai.toISOString(),
        timestampAkhir: c.timestampAkhir.toISOString(),
        catatan: c.catatan,
        kodeKamera: c.cctv.kodeKamera,
        posisi: c.cctv.posisi,
        videoTersedia,
        videoUrl,
      };
    }),
    riwayatStatus: raw.riwayatPenanganan.map((r) => ({
      idRiwayat: r.idRiwayat,
      jenisAktivitas: r.jenisAktivitas,
      statusLama: (r.statusLama as StatusLaporanValue | null) ?? null,
      statusBaru: (r.statusBaru as StatusLaporanValue | null) ?? null,
      catatan: r.catatan,
      createdAt: r.createdAt.toISOString(),
      satgasId: r.satgasId,
      satgasNama: r.satgas.nama,
    })),
  };
}

export async function getDetailKasusById(
  idLaporan: string,
  db = prisma,
  options?: {
    checkPrivateClipExists?: (fileUrl: string) => Promise<boolean>;
  }
): Promise<
  | { status: "FOUND"; data: DetailKasusDTO }
  | { status: "NOT_FOUND" }
  | { status: "ERROR" }
> {
  const cleanId = idLaporan.trim();
  if (!cleanId || cleanId.length > 30) {
    return { status: "NOT_FOUND" };
  }

  try {
    const raw = await db.laporan.findUnique({
      where: { idLaporan: cleanId },
      select: {
        idLaporan: true,
        nomorKasus: true,
        jenis: true,
        kronologi: true,
        keteranganTambahan: true,
        waktuKejadian: true,
        detailLokasi: true,
        isAnonim: true,
        tingkatUrgensi: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        kategori: {
          select: {
            idKategori: true,
            nama: true,
            deskripsi: true,
          },
        },
        lokasi: {
          select: {
            idLokasi: true,
            namaGedung: true,
            area: true,
          },
        },
        pelapor: {
          select: {
            nama: true,
            jenisPengguna: true,
            nimNip: true,
            email: true,
            noHp: true,
          },
        },
        pihakTerlibat: {
          orderBy: { idPihak: "asc" },
          select: {
            idPihak: true,
            nama: true,
            peran: true,
            keterangan: true,
          },
        },
        buktiLaporan: {
          orderBy: { uploadAt: "asc" },
          select: {
            idBukti: true,
            namaFile: true,
            tipeFile: true,
            uploadAt: true,
          },
        },
        buktiCCTV: {
          orderBy: { tanggalRekaman: "desc" },
          select: {
            idBuktiCCTV: true,
            tanggalRekaman: true,
            timestampMulai: true,
            timestampAkhir: true,
            fileUrl: true,
            catatan: true,
            cctv: {
              select: {
                kodeKamera: true,
                posisi: true,
              },
            },
          },
        },
        riwayatPenanganan: {
          where: {
            OR: [{ statusLama: { not: null } }, { statusBaru: { not: null } }],
          },
          orderBy: [{ createdAt: "desc" }, { idRiwayat: "desc" }],
          select: {
            idRiwayat: true,
            jenisAktivitas: true,
            statusLama: true,
            statusBaru: true,
            catatan: true,
            createdAt: true,
            satgasId: true,
            satgas: {
              select: {
                nama: true,
              },
            },
          },
        },
      },
    });

    if (!raw) {
      return { status: "NOT_FOUND" };
    }

    const rawRow = raw as unknown as RawDetailKasusRow;
    const checkClipExists =
      options?.checkPrivateClipExists ??
      (async (url: string) => (await resolvePrivateCctvFilePath(url)) !== null);

    const cctvAvailability = new Map<string, boolean>();
    await Promise.all(
      rawRow.buktiCCTV.map(async (c) => {
        const parsed = parseCctvClipUrl(c.fileUrl);
        if (parsed.kind === "private" && c.fileUrl) {
          cctvAvailability.set(c.idBuktiCCTV, await checkClipExists(c.fileUrl));
        }
      })
    );

    return {
      status: "FOUND",
      data: shapeDetailKasus(rawRow, cctvAvailability),
    };
  } catch (error) {
    console.error("[US-04 DETAIL_KASUS] Gagal memuat detail laporan:", error);
    return { status: "ERROR" };
  }
}

export async function updateKasusStatus({
  idLaporan,
  actor,
  body,
  db = prisma,
}: {
  idLaporan: string;
  actor: SatgasActorInfo;
  body: unknown;
  db?: typeof prisma;
}): Promise<
  | {
      ok: true;
      status: 200;
      data: {
        status: StatusLaporanValue;
        updatedAt: string;
        riwayatEntry: RiwayatStatusDTO;
      };
    }
  | { ok: false; status: 400 | 404 | 500; message: string }
> {
  const cleanId = idLaporan.trim();
  if (!cleanId || cleanId.length > 30) {
    return {
      ok: false,
      status: 404,
      message: "Laporan kasus tidak ditemukan.",
    };
  }

  try {
    return await db.$transaction(async (tx) => {
      const current = await tx.laporan.findUnique({
        where: { idLaporan: cleanId },
        select: {
          idLaporan: true,
          status: true,
        },
      });

      if (!current) {
        return {
          ok: false as const,
          status: 404 as const,
          message: "Laporan kasus tidak ditemukan.",
        };
      }

      const currentStatus = current.status as StatusLaporanValue;
      const validation = validateStatusUpdatePayload(currentStatus, body);
      if (!validation.ok) {
        return {
          ok: false as const,
          status: 400 as const,
          message: validation.message,
        };
      }

      const updatedLaporan = await tx.laporan.update({
        where: { idLaporan: cleanId },
        data: { status: validation.statusBaru },
        select: {
          status: true,
          updatedAt: true,
        },
      });

      const createdRiwayat = await tx.riwayatPenanganan.create({
        data: {
          jenisAktivitas: "Perubahan Status Laporan",
          statusLama: currentStatus,
          statusBaru: validation.statusBaru,
          catatan: validation.catatan,
          laporanId: cleanId,
          satgasId: actor.idSatgasPPKS,
        },
        select: {
          idRiwayat: true,
          jenisAktivitas: true,
          statusLama: true,
          statusBaru: true,
          catatan: true,
          createdAt: true,
          satgasId: true,
          satgas: {
            select: {
              nama: true,
            },
          },
        },
      });

      return {
        ok: true as const,
        status: 200 as const,
        data: {
          status: updatedLaporan.status as StatusLaporanValue,
          updatedAt: updatedLaporan.updatedAt.toISOString(),
          riwayatEntry: {
            idRiwayat: createdRiwayat.idRiwayat,
            jenisAktivitas: createdRiwayat.jenisAktivitas,
            statusLama: (createdRiwayat.statusLama as StatusLaporanValue | null) ?? null,
            statusBaru: (createdRiwayat.statusBaru as StatusLaporanValue | null) ?? null,
            catatan: createdRiwayat.catatan,
            createdAt: createdRiwayat.createdAt.toISOString(),
            satgasId: createdRiwayat.satgasId,
            satgasNama: createdRiwayat.satgas.nama,
          },
        },
      };
    });
  } catch (error) {
    console.error("[US-04 UPDATE_STATUS] Gagal memperbarui status laporan:", error);
    return {
      ok: false,
      status: 500,
      message: "Gagal memperbarui status laporan. Silakan coba kembali.",
    };
  }
}
