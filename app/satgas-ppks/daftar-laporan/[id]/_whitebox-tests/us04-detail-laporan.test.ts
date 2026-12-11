import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

import {
  formatDateShort,
  formatDateTimeWIB,
  getStatusLabel,
  isValidStatusLaporan,
  maskPelaporByPrivacy,
  resolveSatgasInitials,
  STATUS_LAPORAN_VALUES,
  summarizePihakTerlibat,
  validateStatusUpdatePayload,
} from "../constants";
import {
  mockDetailKasusDTO,
  mockRawKasusAnonim,
  mockRawKasusNonAnonim,
  mockSatgasActor,
} from "./fixtures";
import type { DetailKasusDTO } from "../components/types";
import type { RawDetailKasusRow } from "../service";

const require = createRequire(import.meta.url);
const testDir = dirname(fileURLToPath(import.meta.url));
const featureRoot = resolve(testDir, "..");
const repoRoot = resolve(featureRoot, "../../../..");

interface HarnessOptions {
  session?: {
    user?: {
      id?: string | null;
      name?: string | null;
      email?: string | null;
      role?: string | null;
    } | null;
  } | null;
  satgasRecord?: { idSatgasPPKS: string; nama: string; email: string } | null;
  laporanRow?: RawDetailKasusRow | null;
  buktiCctvRow?: { idBuktiCCTV: string; fileUrl: string } | null;
  uploadDir?: string;
  throwDbError?: boolean;
}

function createHarness(options: HarnessOptions = {}) {
  const dbCalls: Array<{ op: string; args: unknown }> = [];
  const createdRiwayat: Array<Record<string, unknown>> = [];
  const updatedStatusCalls: Array<Record<string, unknown>> = [];

  const currentLaporan =
    options.laporanRow !== undefined ? options.laporanRow : mockRawKasusNonAnonim;

  const satgasRecord =
    options.satgasRecord !== undefined
      ? options.satgasRecord
      : {
          idSatgasPPKS: mockSatgasActor.idSatgasPPKS,
          nama: mockSatgasActor.name,
          email: mockSatgasActor.email,
        };

  const dbMock: {
    satgasPPKS: { findUnique: (args: unknown) => Promise<unknown> };
    laporan: {
      findUnique: (args: { where: { idLaporan: string } }) => Promise<RawDetailKasusRow | null>;
      update: (args: { where: { idLaporan: string }; data: { status: string } }) => Promise<{ status: string; updatedAt: Date }>;
    };
    buktiCCTV: {
      findFirst: (args: { where: { idBuktiCCTV: string; laporanId: string } }) => Promise<{ idBuktiCCTV: string; fileUrl: string } | null>;
    };
    riwayatPenanganan: {
      create: (args: { data: Record<string, unknown> }) => Promise<Record<string, unknown>>;
    };
    $transaction: <T>(fn: (tx: unknown) => Promise<T>) => Promise<T>;
  } = {
    satgasPPKS: {
      findUnique: async (args: unknown) => {
        dbCalls.push({ op: "satgasPPKS.findUnique", args });
        if (options.throwDbError) throw new Error("Simulated DB connection error");
        return satgasRecord;
      },
    },
    laporan: {
      findUnique: async (args: { where: { idLaporan: string } }) => {
        dbCalls.push({ op: "laporan.findUnique", args });
        if (options.throwDbError) throw new Error("Simulated DB connection error");
        if (!currentLaporan || args.where.idLaporan !== currentLaporan.idLaporan) {
          return null;
        }
        return currentLaporan;
      },
      update: async (args: { where: { idLaporan: string }; data: { status: string } }) => {
        dbCalls.push({ op: "laporan.update", args });
        updatedStatusCalls.push(args);
        if (options.throwDbError) throw new Error("Simulated DB write error");
        return {
          status: args.data.status,
          updatedAt: new Date("2025-02-24T08:10:00.000Z"),
        };
      },
    },
    buktiCCTV: {
      findFirst: async (args: { where: { idBuktiCCTV: string; laporanId: string } }) => {
        dbCalls.push({ op: "buktiCCTV.findFirst", args });
        if (options.throwDbError) throw new Error("Simulated DB connection error");
        if (options.buktiCctvRow !== undefined) {
          return options.buktiCctvRow;
        }
        if (!currentLaporan || args.where.laporanId !== currentLaporan.idLaporan) {
          return null;
        }
        const match = currentLaporan.buktiCCTV.find(
          (item) => item.idBuktiCCTV === args.where.idBuktiCCTV
        );
        return match && match.fileUrl
          ? { idBuktiCCTV: match.idBuktiCCTV, fileUrl: match.fileUrl }
          : null;
      },
    },
    riwayatPenanganan: {
      create: async (args: { data: Record<string, unknown> }) => {
        dbCalls.push({ op: "riwayatPenanganan.create", args });
        createdRiwayat.push(args.data);
        if (options.throwDbError) throw new Error("Simulated DB write error");
        return {
          idRiwayat: "riw-new-001",
          jenisAktivitas: args.data.jenisAktivitas,
          statusLama: args.data.statusLama,
          statusBaru: args.data.statusBaru,
          catatan: args.data.catatan ?? null,
          createdAt: new Date("2025-02-24T08:10:00.000Z"),
          satgasId: args.data.satgasId,
          satgas: { nama: satgasRecord?.nama ?? "Satgas PPKS" },
        };
      },
    },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      return fn(dbMock);
    },
  };

  class RedirectSentinel extends Error {
    constructor(readonly url: string) {
      super(`NEXT_REDIRECT:${url}`);
    }
  }
  class NotFoundSentinel extends Error {
    constructor() {
      super("NEXT_NOT_FOUND");
    }
  }

  const moduleCache = new Map<string, { exports: Record<string, unknown> }>();

  function resolveTarget(baseDir: string, requestPath: string): string {
    const candidates = [
      resolve(baseDir, requestPath),
      resolve(baseDir, `${requestPath}.ts`),
      resolve(baseDir, `${requestPath}.tsx`),
      resolve(baseDir, requestPath, "index.ts"),
      resolve(baseDir, requestPath, "index.tsx"),
    ];
    for (const candidate of candidates) {
      if (existsSync(candidate)) return candidate;
    }
    return resolve(baseDir, requestPath);
  }

  function loadModule(relativeOrAbsolutePath: string): Record<string, unknown> {
    const absolute = relativeOrAbsolutePath.startsWith(repoRoot)
      ? relativeOrAbsolutePath
      : resolve(featureRoot, relativeOrAbsolutePath);

    const allowedSatgasShared = resolve(repoRoot, "app/satgas-ppks/components");
    const allowedDaftarLaporanIcons = resolve(
      repoRoot,
      "app/satgas-ppks/daftar-laporan/components/icons.tsx"
    );
    assert.ok(
      absolute.startsWith(featureRoot + sep) ||
        absolute.startsWith(allowedSatgasShared + sep) ||
        absolute === allowedDaftarLaporanIcons,
      `Blocked unexpected module load: ${absolute}`
    );

    const cached = moduleCache.get(absolute);
    if (cached) return cached.exports;

    const compiledModule = { exports: {} as Record<string, unknown> };
    moduleCache.set(absolute, compiledModule);

    const source = readFileSync(absolute, "utf8");
    const transpiled = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
      fileName: absolute,
    }).outputText;

    const localDir = dirname(absolute);

    function scopedRequire(specifier: string): unknown {
      if (specifier === "@/lib/prisma") return { __esModule: true, default: dbMock };
      if (specifier === "@/lib/auth") return { authOptions: {} };
      if (specifier === "@/lib/report-files") {
        return {
          getReportUploadDirectory: () =>
            options.uploadDir ?? resolve(repoRoot, ".private-uploads"),
        };
      }
      if (specifier === "next-auth") {
        return {
          getServerSession: async () =>
            options.session !== undefined
              ? options.session
              : {
                  user: {
                    id: mockSatgasActor.idSatgasPPKS,
                    name: mockSatgasActor.name,
                    email: mockSatgasActor.email,
                    role: "SATGAS",
                  },
                },
        };
      }
      if (specifier === "next-auth/react") {
        return { signOut: async () => undefined };
      }
      if (specifier === "next/server") {
        return {
          NextResponse: {
            json: (data: unknown, init?: ResponseInit) => Response.json(data, init),
          },
        };
      }
      if (specifier === "next/navigation") {
        return {
          redirect: (url: string) => {
            throw new RedirectSentinel(url);
          },
          notFound: () => {
            throw new NotFoundSentinel();
          },
          useRouter: () => ({ refresh: () => undefined, push: () => undefined }),
          usePathname: () => `/satgas-ppks/daftar-laporan/${mockDetailKasusDTO.idLaporan}`,
        };
      }
      if (specifier === "next/link") {
        return {
          __esModule: true,
          default: ({
            href,
            children,
            ...rest
          }: {
            href: string;
            children?: React.ReactNode;
          }) => React.createElement("a", { href, ...rest }, children),
        };
      }
      if (specifier.startsWith(".")) {
        return loadModule(resolveTarget(localDir, specifier));
      }
      return require(specifier);
    }

    const wrapper = new Function(
      "exports",
      "require",
      "module",
      "__filename",
      "__dirname",
      transpiled
    );
    wrapper(
      compiledModule.exports,
      scopedRequire,
      compiledModule,
      absolute,
      localDir
    );
    return compiledModule.exports;
  }

  return {
    dbMock,
    dbCalls,
    createdRiwayat,
    updatedStatusCalls,
    loadModule,
    RedirectSentinel,
    NotFoundSentinel,
  };
}

describe("US-04 White Box Testing - Detail Laporan Kasus & Manajemen Status Penanganan (Satgas PPKS)", () => {
  // ============================================================================
  // SUITE 1: ATURAN PRIVASI PELAPOR, PIHAK TERLIBAT & VALIDASI STATUS (CONSTANTS)
  // ============================================================================
  describe("1. Validasi Status, Privasi Pelapor, dan Ringkasan Pihak Terlibat", () => {
    it("TC-01: [AC-01.5 Privacy Masking] Menyamarkan seluruh identitas pelapor ketika isAnonim === true", () => {
      const masked = maskPelaporByPrivacy(true, {
        nama: "Rahasia Asli",
        jenisPengguna: "MAHASISWA",
        nimNip: "1301219999",
        email: "rahasia@telkomuniversity.ac.id",
        noHp: "08123456789",
      });

      assert.equal(masked.isAnonim, true);
      assert.equal(masked.nama, "Pelapor Anonim");
      assert.equal(masked.jenisPengguna, null);
      assert.equal(masked.nimNip, null);
      assert.equal(masked.email, null);
      assert.equal(masked.noHp, null);
    });

    it("TC-02: [AC-01.5 Privacy Open] Menampilkan identitas lengkap pelapor ketika isAnonim === false", () => {
      const visible = maskPelaporByPrivacy(false, {
        nama: "Nadia Putri",
        jenisPengguna: "MAHASISWA",
        nimNip: "1301210099",
        email: "nadia.putri@student.telkomuniversity.ac.id",
        noHp: "081299990000",
      });

      assert.equal(visible.isAnonim, false);
      assert.equal(visible.nama, "Nadia Putri");
      assert.equal(visible.jenisPengguna, "MAHASISWA");
      assert.equal(visible.nimNip, "1301210099");
      assert.equal(visible.email, "nadia.putri@student.telkomuniversity.ac.id");
      assert.equal(visible.noHp, "081299990000");
    });

    it("TC-03: [AC-01.3 Pihak Terlibat] Meringkas jumlah pihak terlibat berdasarkan peran dan menangani daftar kosong", () => {
      const summary = summarizePihakTerlibat([
        { peran: "PELAKU" },
        { peran: "SAKSI" },
        { peran: "SAKSI" },
      ]);
      assert.equal(summary, "1 terlapor, 2 saksi");

      const emptySummary = summarizePihakTerlibat([]);
      assert.equal(emptySummary, "Tidak ada pihak terlibat yang dicatat");
    });

    it("TC-04: [AC-02 Enum Status] Memvalidasi seluruh enum StatusLaporan dari schema Prisma", () => {
      assert.deepEqual(STATUS_LAPORAN_VALUES, [
        "DITERIMA",
        "DIVERIFIKASI",
        "DITANGANI",
        "SELESAI",
        "TIDAK_VALID",
      ]);
      assert.equal(isValidStatusLaporan("DITANGANI"), true);
      assert.equal(isValidStatusLaporan("REVIEW"), false);
      assert.equal(getStatusLabel("TIDAK_VALID"), "Tidak Valid");
    });

    it("TC-05: [AC-02 Payload Validation] Menolak status tidak valid, status sama dengan saat ini, dan catatan > 500 karakter", () => {
      const invalidBody = validateStatusUpdatePayload("DITERIMA", null);
      assert.equal(invalidBody.ok, false);
      assert.equal(invalidBody.status, 400);

      const invalidEnum = validateStatusUpdatePayload("DITERIMA", {
        statusBaru: "STATUS_ASAL",
      });
      assert.equal(invalidEnum.ok, false);

      const sameStatus = validateStatusUpdatePayload("DIVERIFIKASI", {
        statusBaru: "DIVERIFIKASI",
        catatan: "Tidak berubah",
      });
      assert.equal(sameStatus.ok, false);
      assert.match(sameStatus.message, /berbeda/);

      const longNote = validateStatusUpdatePayload("DITERIMA", {
        statusBaru: "DIVERIFIKASI",
        catatan: "a".repeat(501),
      });
      assert.equal(longNote.ok, false);
      assert.match(longNote.message, /maksimal 500/);

      const validPayload = validateStatusUpdatePayload("DITERIMA", {
        statusBaru: "DIVERIFIKASI",
        catatan: "  Data lengkap  ",
      });
      assert.equal(validPayload.ok, true);
      if (validPayload.ok) {
        assert.equal(validPayload.statusBaru, "DIVERIFIKASI");
        assert.equal(validPayload.catatan, "Data lengkap");
      }
    });

    it("TC-06: [Formatting & Initials] Memformat tanggal WIB dan inisial Satgas PPKS dengan benar", () => {
      assert.equal(resolveSatgasInitials("Rina Santoso"), "RS");
      assert.equal(resolveSatgasInitials(""), "SP");
      assert.match(formatDateTimeWIB("2025-02-24T02:32:00.000Z"), /WIB$/);
      assert.ok(formatDateShort("2025-02-24T02:32:00.000Z").length > 5);
    });
  });

  // ============================================================================
  // SUITE 2: LOGIKA SERVICE & OTORISASI SATGAS PPKS (service.ts)
  // ============================================================================
  describe("2. Service Layer: Auth Guard, Fetch Detail Kasus, dan Transaksi Audit Trail Status", () => {
    it("TC-07: [Auth Guard] Menolak akses (401/403) jika tidak ada session, role bukan SATGAS, atau akun Satgas tidak terdaftar", async () => {
      const h = createHarness();
      const service = h.loadModule("service.ts") as {
        verifySatgasActor: (s: unknown) => Promise<{ ok: boolean; status?: number }>;
      };

      const noSession = await service.verifySatgasActor(null);
      assert.equal(noSession.ok, false);
      assert.equal(noSession.status, 401);

      const pelaporSession = await service.verifySatgasActor({
        user: { id: "pel-01", role: "PELAPOR" },
      });
      assert.equal(pelaporSession.ok, false);
      assert.equal(pelaporSession.status, 403);

      const hMissingAccount = createHarness({ satgasRecord: null });
      const serviceMissing = hMissingAccount.loadModule("service.ts") as {
        verifySatgasActor: (s: unknown) => Promise<{ ok: boolean; status?: number }>;
      };
      const missingAccount = await serviceMissing.verifySatgasActor({
        user: { id: "satgas-ghost", role: "SATGAS" },
      });
      assert.equal(missingAccount.ok, false);
      assert.equal(missingAccount.status, 403);
    });

    it("TC-08: [AC-01 Detail Fetch & Privacy] Mengambil detail laporan lengkap dan memastikan PII pelapor anonim tidak terkirim", async () => {
      const hAnon = createHarness({ laporanRow: mockRawKasusAnonim });
      const serviceAnon = hAnon.loadModule("service.ts") as {
        getDetailKasusById: (
          id: string
        ) => Promise<{ status: string; data?: DetailKasusDTO }>;
      };

      const anonRes = await serviceAnon.getDetailKasusById(mockRawKasusAnonim.idLaporan);
      assert.equal(anonRes.status, "FOUND");
      assert.equal(anonRes.data?.isAnonim, true);
      assert.equal(anonRes.data?.pelapor.nama, "Pelapor Anonim");
      assert.equal(anonRes.data?.pelapor.email, null);
      assert.equal(anonRes.data?.pelapor.nimNip, null);
      assert.equal(anonRes.data?.pelapor.noHp, null);

      const serialized = JSON.stringify(anonRes.data);
      assert.equal(serialized.includes("rahasia@student.telkomuniversity.ac.id"), false);
      assert.equal(serialized.includes("1301218888"), false);
    });

    it("TC-09: [Not Found & Error Handling] Mengembalikan NOT_FOUND saat ID tidak ada atau terlalu panjang, dan ERROR saat DB gagal", async () => {
      const hMissing = createHarness({ laporanRow: null });
      const serviceMissing = hMissing.loadModule("service.ts") as {
        getDetailKasusById: (id: string) => Promise<{ status: string }>;
      };
      assert.equal((await serviceMissing.getDetailKasusById("tidak-ada")).status, "NOT_FOUND");
      assert.equal((await serviceMissing.getDetailKasusById("x".repeat(31))).status, "NOT_FOUND");

      const hErr = createHarness({ throwDbError: true });
      const serviceErr = hErr.loadModule("service.ts") as {
        getDetailKasusById: (id: string) => Promise<{ status: string }>;
      };
      assert.equal((await serviceErr.getDetailKasusById("lap-us04-001")).status, "ERROR");
    });

    it("TC-10: [AC-02, AC-03, AC-04 Atomic Update] Memperbarui status laporan dan otomatis mencatat statusLama -> statusBaru, satgasId, dan timestamp", async () => {
      const h = createHarness({ laporanRow: mockRawKasusNonAnonim });
      const service = h.loadModule("service.ts") as {
        updateKasusStatus: (args: {
          idLaporan: string;
          actor: typeof mockSatgasActor;
          body: unknown;
        }) => Promise<{
          ok: boolean;
          status: number;
          data?: {
            status: string;
            updatedAt: string;
            riwayatEntry: {
              statusLama: string;
              statusBaru: string;
              satgasId: string;
              satgasNama: string;
              catatan: string | null;
              createdAt: string;
            };
          };
        }>;
      };

      const res = await service.updateKasusStatus({
        idLaporan: mockRawKasusNonAnonim.idLaporan,
        actor: mockSatgasActor,
        body: {
          statusBaru: "DITANGANI",
          catatan: "Kasus mulai ditangani oleh tim Satgas.",
        },
      });

      assert.equal(res.ok, true);
      assert.equal(res.status, 200);
      assert.equal(res.data?.status, "DITANGANI");
      assert.equal(res.data?.riwayatEntry.statusLama, "DIVERIFIKASI");
      assert.equal(res.data?.riwayatEntry.statusBaru, "DITANGANI");
      assert.equal(res.data?.riwayatEntry.satgasId, mockSatgasActor.idSatgasPPKS);
      assert.equal(res.data?.riwayatEntry.satgasNama, mockSatgasActor.name);
      assert.equal(
        res.data?.riwayatEntry.catatan,
        "Kasus mulai ditangani oleh tim Satgas."
      );
      assert.ok(Date.parse(res.data!.riwayatEntry.createdAt) > 0);
      assert.equal(h.updatedStatusCalls.length, 1);
      assert.equal(h.createdRiwayat.length, 1);
    });
  });

  // ============================================================================
  // SUITE 3: ROUTE HANDLER PATCH /status (status/route.ts) & PAGE GUARD (page.tsx)
  // ============================================================================
  describe("3. HTTP Route Handler PATCH Status & Server Page Guards", () => {
    it("TC-11: [Route Handler Security] Menolak lintas origin, content-type non-JSON, dan session bukan SATGAS", async () => {
      const h = createHarness({
        session: { user: { id: "pel-01", role: "PELAPOR" } },
      });
      const route = h.loadModule("status/route.ts") as {
        PATCH: (
          req: Request,
          ctx: { params: Promise<{ id: string }> }
        ) => Promise<Response>;
      };

      const crossOriginReq = new Request(
        "http://localhost:3000/satgas-ppks/daftar-laporan/lap-us04-001/status",
        {
          method: "PATCH",
          headers: {
            origin: "https://evil.example.com",
            "content-type": "application/json",
          },
          body: JSON.stringify({ statusBaru: "DITANGANI" }),
        }
      );
      const crossRes = await route.PATCH(crossOriginReq, {
        params: Promise.resolve({ id: "lap-us04-001" }),
      });
      assert.equal(crossRes.status, 403);

      const wrongMimeReq = new Request(
        "http://localhost:3000/satgas-ppks/daftar-laporan/lap-us04-001/status",
        {
          method: "PATCH",
          headers: {
            origin: "http://localhost:3000",
            "content-type": "text/plain",
          },
          body: "statusBaru=DITANGANI",
        }
      );
      const wrongMimeRes = await route.PATCH(wrongMimeReq, {
        params: Promise.resolve({ id: "lap-us04-001" }),
      });
      assert.equal(wrongMimeRes.status, 415);

      const forbiddenReq = new Request(
        "http://localhost:3000/satgas-ppks/daftar-laporan/lap-us04-001/status",
        {
          method: "PATCH",
          headers: {
            origin: "http://localhost:3000",
            "content-type": "application/json",
          },
          body: JSON.stringify({ statusBaru: "DITANGANI" }),
        }
      );
      const forbiddenRes = await route.PATCH(forbiddenReq, {
        params: Promise.resolve({ id: "lap-us04-001" }),
      });
      assert.equal(forbiddenRes.status, 403);
    });

    it("TC-12: [Route Handler Happy Path & 404] Berhasil update status via PATCH dan mengembalikan 404 jika kasus tidak ditemukan", async () => {
      const h = createHarness({ laporanRow: mockRawKasusNonAnonim });
      const route = h.loadModule("status/route.ts") as {
        PATCH: (
          req: Request,
          ctx: { params: Promise<{ id: string }> }
        ) => Promise<Response>;
      };

      const validReq = new Request(
        "http://localhost:3000/satgas-ppks/daftar-laporan/lap-us04-001/status",
        {
          method: "PATCH",
          headers: {
            origin: "http://localhost:3000",
            "content-type": "application/json",
          },
          body: JSON.stringify({ statusBaru: "SELESAI", catatan: "Kasus selesai." }),
        }
      );
      const validRes = await route.PATCH(validReq, {
        params: Promise.resolve({ id: "lap-us04-001" }),
      });
      assert.equal(validRes.status, 200);
      const json = (await validRes.json()) as {
        success: boolean;
        data: { status: string; riwayatEntry: { satgasId: string; statusBaru: string } };
      };
      assert.equal(json.success, true);
      assert.equal(json.data.status, "SELESAI");
      assert.equal(json.data.riwayatEntry.satgasId, mockSatgasActor.idSatgasPPKS);

      const missingReq = new Request(
        "http://localhost:3000/satgas-ppks/daftar-laporan/lap-missing/status",
        {
          method: "PATCH",
          headers: {
            origin: "http://localhost:3000",
            "content-type": "application/json",
          },
          body: JSON.stringify({ statusBaru: "SELESAI" }),
        }
      );
      const missingRes = await route.PATCH(missingReq, {
        params: Promise.resolve({ id: "lap-missing" }),
      });
      assert.equal(missingRes.status, 404);
    });

    it("TC-13: [Server Page Guards] Redirect ke /login jika belum login Satgas dan memanggil notFound() jika ID kasus tidak ada", async () => {
      const hNoAuth = createHarness({ session: null });
      const pageNoAuth = hNoAuth.loadModule("page.tsx") as {
        default: (ctx: { params: Promise<{ id: string }> }) => Promise<unknown>;
      };
      await assert.rejects(
        () => pageNoAuth.default({ params: Promise.resolve({ id: "lap-us04-001" }) }),
        (err: unknown) =>
          err instanceof hNoAuth.RedirectSentinel &&
          err.url.includes("/login?callbackUrl=")
      );

      const hNotFound = createHarness({ laporanRow: null });
      const pageNotFound = hNotFound.loadModule("page.tsx") as {
        default: (ctx: { params: Promise<{ id: string }> }) => Promise<unknown>;
      };
      await assert.rejects(
        () => pageNotFound.default({ params: Promise.resolve({ id: "lap-hilang" }) }),
        (err: unknown) => err instanceof hNotFound.NotFoundSentinel
      );
    });
  });

  // ============================================================================
  // SUITE 4: RENDERING KOMPONEN UI DETAIL, BUKTI, FORM & RIWAYAT STATUS
  // ============================================================================
  describe("4. Rendering Komponen UI Detail Kasus, Bukti, Privasi, Form Status, dan Riwayat", () => {
    it("TC-14: [AC-01 Render Detail & Privasi] Merender kronologi, lokasi, waktu, pihak terlibat, dan menyamarkan pelapor anonim", () => {
      const h = createHarness();
      const InformasiLaporanCard = h.loadModule("components/InformasiLaporanCard.tsx")
        .default as React.ComponentType<{ kasus: DetailKasusDTO }>;

      const htmlVisible = renderToStaticMarkup(
        React.createElement(InformasiLaporanCard, { kasus: mockDetailKasusDTO })
      );
      assert.match(htmlVisible, /perundungan verbal/);
      assert.match(htmlVisible, /Gedung Tokong Nanas/);
      assert.match(htmlVisible, /Terlapor X/);
      assert.match(htmlVisible, /Saksi Y/);
      assert.match(htmlVisible, /Nadia Putri/);
      assert.match(htmlVisible, /1301210099/);

      const anonKasus: DetailKasusDTO = {
        ...mockDetailKasusDTO,
        isAnonim: true,
        pelapor: {
          isAnonim: true,
          nama: "Pelapor Anonim",
          jenisPengguna: null,
          nimNip: null,
          email: null,
          noHp: null,
        },
      };
      const htmlAnon = renderToStaticMarkup(
        React.createElement(InformasiLaporanCard, { kasus: anonKasus })
      );
      assert.match(htmlAnon, /Identitas terbatas sesuai pilihan privasi/);
      assert.match(htmlAnon, /Privasi aktif/);
      assert.equal(htmlAnon.includes("Nadia Putri"), false);
      assert.equal(htmlAnon.includes("1301210099"), false);
    });

    it("TC-15: [AC-01.4 Render Bukti & Pemutar CCTV] Merender tautan bukti, pemutar <video controls> saat video CCTV tersedia, dan menyembunyikan pemutar saat hanya referensi", () => {
      const h = createHarness();
      const BuktiPendukungCard = h.loadModule("components/BuktiPendukungCard.tsx")
        .default as React.ComponentType<{
        buktiLaporan: DetailKasusDTO["buktiLaporan"];
        buktiCCTV: DetailKasusDTO["buktiCCTV"];
      }>;

      const htmlWithEvidence = renderToStaticMarkup(
        React.createElement(BuktiPendukungCard, {
          buktiLaporan: mockDetailKasusDTO.buktiLaporan,
          buktiCCTV: mockDetailKasusDTO.buktiCCTV,
        })
      );
      assert.match(htmlWithEvidence, /foto-lokasi-01\.jpg/);
      assert.match(htmlWithEvidence, /\/api\/laporan\/bukti\/bkt-001/);
      assert.match(htmlWithEvidence, /kronologi-kejadian\.pdf/);
      assert.match(htmlWithEvidence, /CCTV-GKU-07/);
      assert.match(htmlWithEvidence, /<video[^>]*controls/);
      assert.match(
        htmlWithEvidence,
        /\/satgas-ppks\/daftar-laporan\/lap-us04-001\/cctv\/cctv-bkt-001/
      );
      assert.match(htmlWithEvidence, /Buka Video/);
      assert.match(htmlWithEvidence, /3 item/);

      const htmlRefOnlyCctv = renderToStaticMarkup(
        React.createElement(BuktiPendukungCard, {
          buktiLaporan: [],
          buktiCCTV: [
            {
              ...mockDetailKasusDTO.buktiCCTV[0],
              videoTersedia: false,
              videoUrl: null,
            },
          ],
        })
      );
      assert.match(htmlRefOnlyCctv, /Referensi rekaman CCTV/);
      assert.match(htmlRefOnlyCctv, /Referensi saja · video belum tersedia/);
      assert.equal(htmlRefOnlyCctv.includes("<video"), false);
      assert.equal(htmlRefOnlyCctv.includes("Buka Video"), false);

      const htmlEmpty = renderToStaticMarkup(
        React.createElement(BuktiPendukungCard, {
          buktiLaporan: [],
          buktiCCTV: [],
        })
      );
      assert.match(htmlEmpty, /Belum ada lampiran bukti pendukung/);
    });

    it("TC-16: [AC-02 & AC-04 Render Form Status & Riwayat] Merender opsi status enum dan kronologi statusLama -> statusBaru + petugas", () => {
      const h = createHarness();
      const StatusUpdateForm = h.loadModule("components/StatusUpdateForm.tsx")
        .default as React.ComponentType<{
        currentStatus: DetailKasusDTO["status"];
        isSubmitting: boolean;
        errorMessage: string | null;
        successMessage: string | null;
        onSubmit: (s: DetailKasusDTO["status"], c: string) => Promise<void>;
      }>;
      const StatusHistoryPanel = h.loadModule("components/StatusHistoryPanel.tsx")
        .default as React.ComponentType<{
        currentStatus: DetailKasusDTO["status"];
        updatedAt: string;
        createdAt: string;
        riwayatStatus: DetailKasusDTO["riwayatStatus"];
      }>;

      const formHtml = renderToStaticMarkup(
        React.createElement(StatusUpdateForm, {
          currentStatus: "DIVERIFIKASI",
          isSubmitting: false,
          errorMessage: null,
          successMessage: null,
          onSubmit: async () => undefined,
        })
      );
      assert.match(formHtml, /value="DITERIMA"/);
      assert.match(formHtml, /value="DIVERIFIKASI"/);
      assert.match(formHtml, /value="DITANGANI"/);
      assert.match(formHtml, /value="SELESAI"/);
      assert.match(formHtml, /value="TIDAK_VALID"/);
      assert.match(formHtml, /Simpan Pembaruan/);

      const historyHtml = renderToStaticMarkup(
        React.createElement(StatusHistoryPanel, {
          currentStatus: "DIVERIFIKASI",
          updatedAt: mockDetailKasusDTO.updatedAt,
          createdAt: mockDetailKasusDTO.createdAt,
          riwayatStatus: mockDetailKasusDTO.riwayatStatus,
        })
      );
      assert.match(historyHtml, /Riwayat Status/);
      assert.match(historyHtml, /Status diubah dari Diterima menjadi Diverifikasi/);
      assert.match(historyHtml, /Rina Santoso \(satgas-001\)/);
      assert.match(historyHtml, /Laporan diterima/);
    });

    it("TC-17: [Bukti CCTV Availability & Streaming Route] Memeriksa ketersediaan cuplikan, memblokir non-SATGAS & path traversal, serta mendukung Range 206", async () => {
      const tempRoot = mkdtempSync(join(tmpdir(), "safespace-cctv-test-"));
      try {
        const cctvDir = join(tempRoot, "cctv");
        mkdirSync(cctvDir, { recursive: true });
        const clipBytes = Buffer.from("0123456789ABCDEF");
        writeFileSync(join(cctvDir, "clip-valid.mp4"), clipBytes);

        const rawWithClips: RawDetailKasusRow = {
          ...mockRawKasusNonAnonim,
          buktiCCTV: [
            {
              ...mockRawKasusNonAnonim.buktiCCTV[0],
              idBuktiCCTV: "cctv-real",
              fileUrl: "private://cctv/clip-valid.mp4",
            },
            {
              ...mockRawKasusNonAnonim.buktiCCTV[0],
              idBuktiCCTV: "cctv-ref",
              fileUrl: "ref://CCTV-GKU-07",
            },
            {
              ...mockRawKasusNonAnonim.buktiCCTV[0],
              idBuktiCCTV: "cctv-missing",
              fileUrl: "private://cctv/tidak-ada.mp4",
            },
          ],
        };

        const hService = createHarness({
          laporanRow: rawWithClips,
          uploadDir: tempRoot,
        });
        const service = hService.loadModule("service.ts") as {
          getDetailKasusById: (
            id: string
          ) => Promise<{ status: string; data?: DetailKasusDTO }>;
        };
        const detail = await service.getDetailKasusById(rawWithClips.idLaporan);
        assert.equal(detail.status, "FOUND");
        assert.equal(detail.data?.buktiCCTV[0].videoTersedia, true);
        assert.equal(
          detail.data?.buktiCCTV[0].videoUrl,
          `/satgas-ppks/daftar-laporan/${rawWithClips.idLaporan}/cctv/cctv-real`
        );
        assert.equal(detail.data?.buktiCCTV[1].videoTersedia, false);
        assert.equal(detail.data?.buktiCCTV[1].videoUrl, null);
        assert.equal(detail.data?.buktiCCTV[2].videoTersedia, false);
        assert.equal(detail.data?.buktiCCTV[2].videoUrl, null);

        // Proteksi path traversal pada cctv-media.ts
        const media = hService.loadModule("cctv-media.ts") as {
          parseCctvClipUrl: (u: string) => { kind: string };
          parseByteRange: (h: string | null, s: number) => { start: number; end: number } | null;
        };
        assert.equal(media.parseCctvClipUrl("private://cctv/../secret.mp4").kind, "none");
        assert.equal(media.parseCctvClipUrl("private://cctv/script.exe").kind, "none");
        assert.deepEqual(media.parseByteRange("bytes=0-3", 16), { start: 0, end: 3 });
        assert.equal(media.parseByteRange("bytes=99-100", 16), null);

        // Route handler: non-SATGAS ditolak 403
        const hForbidden = createHarness({
          session: { user: { id: "pel-01", role: "PELAPOR" } },
          buktiCctvRow: { idBuktiCCTV: "cctv-real", fileUrl: "private://cctv/clip-valid.mp4" },
          uploadDir: tempRoot,
        });
        const routeForbidden = hForbidden.loadModule("cctv/[idBuktiCCTV]/route.ts") as {
          GET: (req: Request, ctx: { params: Promise<{ id: string; idBuktiCCTV: string }> }) => Promise<Response>;
        };
        const res403 = await routeForbidden.GET(
          new Request("http://localhost:3000/satgas-ppks/daftar-laporan/lap-us04-001/cctv/cctv-real"),
          { params: Promise.resolve({ id: "lap-us04-001", idBuktiCCTV: "cctv-real" }) }
        );
        assert.equal(res403.status, 403);

        // Route handler: SATGAS valid mendapat 200 penuh dan 206 Partial Content dengan Range
        const hSatgas = createHarness({
          buktiCctvRow: { idBuktiCCTV: "cctv-real", fileUrl: "private://cctv/clip-valid.mp4" },
          uploadDir: tempRoot,
        });
        const routeSatgas = hSatgas.loadModule("cctv/[idBuktiCCTV]/route.ts") as {
          GET: (req: Request, ctx: { params: Promise<{ id: string; idBuktiCCTV: string }> }) => Promise<Response>;
          HEAD: (req: Request, ctx: { params: Promise<{ id: string; idBuktiCCTV: string }> }) => Promise<Response>;
        };
        const res200 = await routeSatgas.GET(
          new Request("http://localhost:3000/satgas-ppks/daftar-laporan/lap-us04-001/cctv/cctv-real"),
          { params: Promise.resolve({ id: "lap-us04-001", idBuktiCCTV: "cctv-real" }) }
        );
        assert.equal(res200.status, 200);
        assert.equal(res200.headers.get("content-type"), "video/mp4");
        assert.equal(await res200.text(), "0123456789ABCDEF");

        const res206 = await routeSatgas.GET(
          new Request("http://localhost:3000/satgas-ppks/daftar-laporan/lap-us04-001/cctv/cctv-real", {
            headers: { range: "bytes=2-5" },
          }),
          { params: Promise.resolve({ id: "lap-us04-001", idBuktiCCTV: "cctv-real" }) }
        );
        assert.equal(res206.status, 206);
        assert.equal(res206.headers.get("content-range"), "bytes 2-5/16");
        assert.equal(await res206.text(), "2345");

        const resHead = await routeSatgas.HEAD(
          new Request("http://localhost:3000/satgas-ppks/daftar-laporan/lap-us04-001/cctv/cctv-real", {
            method: "HEAD",
          }),
          { params: Promise.resolve({ id: "lap-us04-001", idBuktiCCTV: "cctv-real" }) }
        );
        assert.equal(resHead.status, 200);
        assert.equal(resHead.headers.get("content-length"), "16");
      } finally {
        rmSync(tempRoot, { recursive: true, force: true });
      }
    });
  });
});
