import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

import type {
  AuditActivityItem,
  RawAuditSourceRow,
} from "../audit-log";

const require = createRequire(import.meta.url);
const testDir = dirname(fileURLToPath(import.meta.url));
const featureRoot = resolve(testDir, "..");
const repoRoot = resolve(featureRoot, "../../../..");

const sampleRawAuditSource: RawAuditSourceRow = {
  idLaporan: "lap-us11-001",
  nomorKasus: "SS-2025-101",
  isAnonim: false,
  pelaporId: "usr-01",
  createdAt: new Date("2025-02-24T01:00:00.000Z"),
  pelapor: { nama: "Nadia Putri" },
  riwayatPenanganan: [
    {
      idRiwayat: "riw-status-1",
      jenisAktivitas: "Perubahan Status Laporan",
      statusLama: "DITERIMA",
      statusBaru: "DIVERIFIKASI",
      catatan: "Laporan lolos verifikasi awal.",
      createdAt: new Date("2025-02-24T03:00:00.000Z"),
      satgasId: "satgas-001",
      satgas: { nama: "Rina Santoso" },
    },
    {
      idRiwayat: "riw-del-bukti-1",
      jenisAktivitas: "Penghapusan Bukti Pendukung",
      statusLama: null,
      statusBaru: null,
      catatan: "Lampiran duplikat dihapus oleh petugas.",
      createdAt: new Date("2025-02-24T04:00:00.000Z"),
      satgasId: "satgas-001",
      satgas: { nama: "Rina Santoso" },
    },
  ],
  buktiLaporan: [
    {
      idBukti: "bkt-001",
      namaFile: "rekaman-suara.mp3",
      tipeFile: "audio/mpeg",
      uploadAt: new Date("2025-02-24T01:05:00.000Z"),
      pelaporId: "usr-01",
    },
  ],
  buktiCCTV: [
    {
      idBuktiCCTV: "cctv-001",
      tanggalRekaman: new Date("2025-02-24T02:30:00.000Z"),
      catatan: "Rekaman lorong lantai 2",
      cctv: { kodeKamera: "CCTV-GKU-07", posisi: "Selasar Lantai 2" },
    },
  ],
  hasilPemeriksaan: [
    {
      idHasil: "hsl-001",
      tanggalPemeriksaan: new Date("2025-02-25T05:00:00.000Z"),
      hasil: "Ditemukan kesesuaian keterangan saksi dan bukti awal.",
      keputusan: "TERBUKTI",
      kesimpulan: "Terjadi pelanggaran kode etik dan perundungan verbal.",
      tindakLanjut: "Pendampingan psikologis dan sanksi akademik.",
      realisasiTindakan: "Jadwal konseling korban telah dilaksanakan.",
      tanggalTindakan: new Date("2025-02-26T07:00:00.000Z"),
      detailTindakan: "Konseling sesi pertama selesai.",
      satgasId: "satgas-002",
      satgas: { nama: "Bagus Pratama" },
    },
  ],
};

function createAuditHarness(options: {
  rawRow?: RawAuditSourceRow | null;
  throwDbError?: boolean;
} = {}) {
  const dbOps: Array<{ op: string; args: unknown }> = [];

  const dbMock = {
    laporan: {
      findUnique: async (args: unknown) => {
        dbOps.push({ op: "laporan.findUnique", args });
        if (options.throwDbError) throw new Error("Simulated DB failure");
        return options.rawRow !== undefined ? options.rawRow : sampleRawAuditSource;
      },
      update: async () => {
        throw new Error("Audit trail MUST NOT update Laporan");
      },
      delete: async () => {
        throw new Error("Audit trail MUST NOT delete Laporan");
      },
    },
    riwayatPenanganan: {
      create: async (args: { data: Record<string, unknown> }) => {
        dbOps.push({ op: "riwayatPenanganan.create", args });
        return {
          idRiwayat: "riw-audit-999",
          ...args.data,
          createdAt: new Date("2025-02-26T09:00:00.000Z"),
          satgas: { nama: "Rina Santoso" },
        };
      },
      update: async () => {
        throw new Error("AC-04 Violation: audit log cannot be updated");
      },
      delete: async () => {
        throw new Error("AC-04 Violation: audit log cannot be deleted");
      },
    },
  };

  const cache = new Map<string, { exports: Record<string, unknown> }>();

  function resolveTarget(baseDir: string, requestPath: string): string {
    const candidates = [
      resolve(baseDir, requestPath),
      resolve(baseDir, `${requestPath}.ts`),
      resolve(baseDir, `${requestPath}.tsx`),
    ];
    for (const c of candidates) {
      if (existsSync(c)) return c;
    }
    return resolve(baseDir, requestPath);
  }

  function loadModule(relPath: string): Record<string, unknown> {
    const abs = relPath.startsWith(repoRoot) ? relPath : resolve(featureRoot, relPath);
    const allowedIcons = resolve(
      repoRoot,
      "app/satgas-ppks/daftar-laporan/components/icons.tsx"
    );
    assert.ok(
      abs.startsWith(featureRoot + sep) || abs === allowedIcons,
      `Unexpected module load: ${abs}`
    );

    const existing = cache.get(abs);
    if (existing) return existing.exports;

    const mod = { exports: {} as Record<string, unknown> };
    cache.set(abs, mod);

    const transpiled = ts.transpileModule(readFileSync(abs, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
      fileName: abs,
    }).outputText;

    const localDir = dirname(abs);
    const scopedRequire = (specifier: string): unknown => {
      if (specifier === "@/lib/prisma") return { __esModule: true, default: dbMock };
      if (specifier.startsWith(".")) {
        return loadModule(resolveTarget(localDir, specifier));
      }
      return require(specifier);
    };

    const fn = new Function(
      "exports",
      "require",
      "module",
      "__filename",
      "__dirname",
      transpiled
    );
    fn(mod.exports, scopedRequire, mod, abs, localDir);
    return mod.exports;
  }

  return { dbOps, loadModule };
}

describe("US-11 White Box Testing - Riwayat Aktivitas & Jejak Perubahan Kasus (Audit Trail Satgas PPKS)", () => {
  it("TC-01: [AC-01 Cakupan 6 Aktivitas DB] Mengagregasi perubahan status, tambah/hapus bukti, hasil pemeriksaan, keputusan, dan tindakan lanjutan", async () => {
    const h = createAuditHarness();
    const auditMod = h.loadModule("audit-log.ts") as {
      getAuditTrailByLaporanId: (
        id: string
      ) => Promise<{ ok: boolean; activities?: AuditActivityItem[] }>;
    };

    const res = await auditMod.getAuditTrailByLaporanId("lap-us11-001");
    assert.equal(res.ok, true);
    const activities = res.activities!;
    const categories = new Set(activities.map((a) => a.kategori));

    assert.equal(categories.has("PERUBAHAN_STATUS"), true);
    assert.equal(categories.has("PENAMBAHAN_BUKTI"), true);
    assert.equal(categories.has("PENGHAPUSAN_BUKTI"), true);
    assert.equal(categories.has("PERUBAHAN_HASIL_PEMERIKSAAN"), true);
    assert.equal(categories.has("PERUBAHAN_KEPUTUSAN"), true);
    assert.equal(categories.has("PERUBAHAN_TINDAKAN_LANJUTAN"), true);
    assert.equal(categories.has("LAPORAN_MASUK"), true);
    assert.equal(activities.length, 8);
  });

  it("TC-02: [AC-01 Append-Only Logger & Validasi] recordAuditActivity mencatat aktivitas otomatis dan menolak input tidak lengkap", async () => {
    const h = createAuditHarness();
    const auditMod = h.loadModule("audit-log.ts") as {
      recordAuditActivity: (args: {
        laporanId: string;
        satgasId: string;
        jenisAktivitas: string;
        catatan?: string;
      }) => Promise<Record<string, unknown>>;
    };

    await assert.rejects(() =>
      auditMod.recordAuditActivity({
        laporanId: "",
        satgasId: "satgas-001",
        jenisAktivitas: "Penambahan Bukti",
      })
    );

    const created = await auditMod.recordAuditActivity({
      laporanId: "lap-us11-001",
      satgasId: "satgas-001",
      jenisAktivitas: "Penambahan Bukti Investigasi",
      catatan: "  Dokumen berita acara  ",
    });

    assert.equal(created.idRiwayat, "riw-audit-999");
    assert.equal(created.catatan, "Dokumen berita acara");
    assert.equal(h.dbOps.length, 1);
    assert.equal(h.dbOps[0].op, "riwayatPenanganan.create");
  });

  it("TC-03: [AC-02 Metadata & Privasi Anonim] Setiap catatan memuat timestamp, pelaku (nama/ID/role), jenis aktivitas, dan menyamarkan pelapor anonim", async () => {
    const anonRaw: RawAuditSourceRow = {
      ...sampleRawAuditSource,
      isAnonim: true,
      pelapor: { nama: "Identitas Rahasia" },
    };
    const h = createAuditHarness({ rawRow: anonRaw });
    const auditMod = h.loadModule("audit-log.ts") as {
      getAuditTrailByLaporanId: (
        id: string
      ) => Promise<{ ok: boolean; activities?: AuditActivityItem[] }>;
    };

    const res = await auditMod.getAuditTrailByLaporanId("lap-us11-001");
    assert.equal(res.ok, true);
    for (const item of res.activities!) {
      assert.ok(Date.parse(item.timestamp) > 0);
      assert.ok(item.pelaku.nama.length > 0);
      assert.ok(item.pelaku.id.length > 0);
      assert.ok(["SATGAS", "PELAPOR", "SISTEM"].includes(item.pelaku.role));
      assert.ok(item.jenisAktivitas.length > 0);
      assert.equal(item.immutable, true);
    }

    const serialized = JSON.stringify(res.activities);
    assert.equal(serialized.includes("Identitas Rahasia"), false);
    assert.equal(serialized.includes("usr-01"), false);
    assert.match(serialized, /Pelapor Anonim/);
  });

  it("TC-04: [AC-03 Pengurutan Kronologis Terbaru vs Terlama] Mengurutkan timeline secara akurat untuk order 'desc' dan 'asc'", () => {
    const h = createAuditHarness();
    const auditMod = h.loadModule("audit-log.ts") as {
      buildAuditActivitiesFromRaw: (raw: RawAuditSourceRow) => AuditActivityItem[];
      sortAuditActivities: (
        items: ReadonlyArray<AuditActivityItem>,
        order: "desc" | "asc"
      ) => AuditActivityItem[];
    };

    const base = auditMod.buildAuditActivitiesFromRaw(sampleRawAuditSource);
    const newestFirst = auditMod.sortAuditActivities(base, "desc");
    const oldestFirst = auditMod.sortAuditActivities(base, "asc");

    assert.ok(
      Date.parse(newestFirst[0].timestamp) >=
        Date.parse(newestFirst[newestFirst.length - 1].timestamp)
    );
    assert.ok(
      Date.parse(oldestFirst[0].timestamp) <=
        Date.parse(oldestFirst[oldestFirst.length - 1].timestamp)
    );
    assert.equal(newestFirst[0].idAktivitas, "tindakan-hsl-001");
    assert.equal(oldestFirst[0].idAktivitas, "laporan-lap-us11-001");
  });

  it("TC-05: [AC-04 Immutability & Graceful Error] Tidak menyediakan operasi update/delete dan menangani error DB secara aman", async () => {
    const h = createAuditHarness({ throwDbError: true });
    const auditMod = h.loadModule("audit-log.ts") as Record<string, unknown>;

    const exportedNames = Object.keys(auditMod);
    for (const name of exportedNames) {
      assert.equal(
        /update|edit|delete|remove|patch/i.test(name),
        false,
        `Unexpected mutable audit export: ${name}`
      );
    }

    const getAudit = auditMod.getAuditTrailByLaporanId as (
      id: string
    ) => Promise<{ ok: boolean }>;
    const errRes = await getAudit("lap-us11-001");
    assert.equal(errRes.ok, false);
  });

  it("TC-06: [AC-03 & AC-04 Render Timeline Read-only] Merender tombol sort Terbaru/Terlama, filter kategori, metadata lengkap, tanpa tombol edit/hapus", () => {
    const h = createAuditHarness();
    const auditMod = h.loadModule("audit-log.ts") as {
      buildAuditActivitiesFromRaw: (raw: RawAuditSourceRow) => AuditActivityItem[];
    };
    const AuditTrailTimeline = h.loadModule("components/AuditTrailTimeline.tsx")
      .default as React.ComponentType<{
      activities: AuditActivityItem[];
      loadError?: boolean;
    }>;

    const activities = auditMod.buildAuditActivitiesFromRaw(sampleRawAuditSource);
    const html = renderToStaticMarkup(
      React.createElement(AuditTrailTimeline, { activities })
    );

    assert.match(html, /Riwayat Aktivitas &amp; Audit Trail Kasus/);
    assert.match(html, /Read-only · Permanen/);
    assert.match(html, /btn-sort-audit-terbaru/);
    assert.match(html, /btn-sort-audit-terlama/);
    assert.match(html, /select-filter-audit-kategori/);
    assert.match(html, /Bagus Pratama/);
    assert.match(html, /satgas-002/);
    assert.match(html, /Peran: Satgas PPKS/);
    assert.match(html, /Penghapusan Bukti Pendukung/);
    assert.match(html, /Keputusan pemeriksaan ditetapkan: Terbukti/);
    assert.equal(/Hapus Log|Edit Log|Ubah Riwayat/i.test(html), false);

    const errorHtml = renderToStaticMarkup(
      React.createElement(AuditTrailTimeline, { activities: [], loadError: true })
    );
    assert.match(errorHtml, /Riwayat aktivitas kasus gagal dimuat dari database/);
  });
});
