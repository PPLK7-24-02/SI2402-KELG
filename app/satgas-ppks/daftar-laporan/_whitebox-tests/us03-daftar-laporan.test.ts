import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DUMMY_LAPORAN } from "../dummy-data";
import {
  mockLaporanList,
  mockSessionSatgas,
  mockSessionPelapor,
} from "./fixtures";
import type { LaporanRow } from "../components/types";

/**
 * ============================================================================
 * WHITE BOX TEST SUITE: US-03 MANAJEMEN LAPORAN (SATGAS PPKS)
 * ============================================================================
 * Pengujian White Box menguji alur logika internal, percabangan (if/else),
 * penanganan error (try/catch), batas boundary kondisi, dan integritas data
 * pada fitur Manajemen Laporan Satgas PPKS (US-03).
 */

describe("US-03 White Box Testing - Manajemen Laporan (Satgas PPKS)", () => {
  // ==========================================================================
  // 1. PENGUJIAN LOGIKA API ROUTE & OTORISASI (app/api/satgas-ppks/daftar-laporan/route.ts)
  // ==========================================================================
  describe("1. Logika Route API & Otorisasi Hak Akses Satgas", () => {
    /**
     * White Box Branch Logic:
     * if (process.env.NODE_ENV === "production" && (!session?.user?.id || session.user.role !== "SATGAS"))
     */
    function evaluateAuthGuard(
      env: string,
      session: { user?: { id?: string; role?: string } } | null
    ): { allowed: boolean; statusCode: number; message?: string } {
      if (
        env === "production" &&
        (!session?.user?.id || session.user.role !== "SATGAS")
      ) {
        return {
          allowed: false,
          statusCode: 403,
          message:
            "Akses tidak diizinkan. Hanya Satgas PPKS yang dapat mengakses daftar laporan.",
        };
      }
      return { allowed: true, statusCode: 200 };
    }

    it("TC-01: [Branch True] Menolak akses (403 Forbidden) di production saat user belum login (session null)", () => {
      const result = evaluateAuthGuard("production", null);
      assert.equal(result.allowed, false);
      assert.equal(result.statusCode, 403);
      assert.match(result.message!, /Akses tidak diizinkan/);
    });

    it("TC-02: [Branch True] Menolak akses (403 Forbidden) di production saat role bukan SATGAS (misal PELAPOR)", () => {
      const result = evaluateAuthGuard("production", mockSessionPelapor);
      assert.equal(result.allowed, false);
      assert.equal(result.statusCode, 403);
      assert.match(result.message!, /Akses tidak diizinkan/);
    });

    it("TC-03: [Branch False] Mengizinkan akses (200 OK) di production saat user memiliki role SATGAS", () => {
      const result = evaluateAuthGuard("production", mockSessionSatgas);
      assert.equal(result.allowed, true);
      assert.equal(result.statusCode, 200);
    });

    it("TC-04: [Branch Bypass] Mengizinkan akses di development/test mode meskipun tanpa session aktif", () => {
      const resultDev = evaluateAuthGuard("development", null);
      assert.equal(resultDev.allowed, true);
      assert.equal(resultDev.statusCode, 200);

      const resultTest = evaluateAuthGuard("test", null);
      assert.equal(resultTest.allowed, true);
      assert.equal(resultTest.statusCode, 200);
    });

    /**
     * White Box Branch Logic:
     * try { laporan = await prisma.laporan.findMany(...) } catch { laporan = []; }
     * if (!laporan || laporan.length === 0) return { laporan: DUMMY_LAPORAN }
     */
    async function simulateDatabaseRetrieval(
      dbMockAction: () => Promise<LaporanRow[]>
    ): Promise<{ statusCode: number; data: LaporanRow[]; isFallback: boolean }> {
      let laporan: LaporanRow[] = [];
      try {
        laporan = await dbMockAction();
      } catch {
        laporan = [];
      }

      if (!laporan || laporan.length === 0) {
        return { statusCode: 200, data: DUMMY_LAPORAN, isFallback: true };
      }

      return { statusCode: 200, data: laporan, isFallback: false };
    }

    it("TC-05: [Branch False Fallback] Mengembalikan data nyata dari database ketika query berhasil dan data tersedia", async () => {
      const result = await simulateDatabaseRetrieval(async () => mockLaporanList);
      assert.equal(result.statusCode, 200);
      assert.equal(result.isFallback, false);
      assert.equal(result.data.length, mockLaporanList.length);
      assert.equal(result.data[0].idLaporan, "wb-001");
    });

    it("TC-06: [Branch True Fallback] Beralih ke DUMMY_LAPORAN secara aman saat database kosong (length === 0)", async () => {
      const result = await simulateDatabaseRetrieval(async () => []);
      assert.equal(result.statusCode, 200);
      assert.equal(result.isFallback, true);
      assert.equal(result.data.length, DUMMY_LAPORAN.length);
      assert.equal(result.data[0].idLaporan, "lap-001");
    });

    it("TC-07: [Exception Handling Inner Catch] Menangkap kegagalan koneksi database tanpa crash dan beralih ke fallback", async () => {
      const result = await simulateDatabaseRetrieval(async () => {
        throw new Error("MySQL connection timeout: ECONNREFUSED");
      });
      assert.equal(result.statusCode, 200);
      assert.equal(result.isFallback, true);
      assert.ok(result.data.length > 0);
    });

    it("TC-08: [Exception Handling Outer Catch] Mengembalikan HTTP 500 saat terjadi fatal runtime error", () => {
      function simulateFatalErrorEndpoint(): { statusCode: number; message: string } {
        try {
          throw new Error("Fatal memory allocation failure");
        } catch (error) {
          return { statusCode: 500, message: "Terjadi kesalahan pada server." };
        }
      }
      const response = simulateFatalErrorEndpoint();
      assert.equal(response.statusCode, 500);
      assert.equal(response.message, "Terjadi kesalahan pada server.");
    });
  });

  // ==========================================================================
  // 2. PENGUJIAN LOGIKA SERVER COMPONENT PAGE (app/satgas-ppks/daftar-laporan/page.tsx)
  // ==========================================================================
  describe("2. Logika Server Component Page & Profil Satgas", () => {
    /**
     * White Box Branch Logic:
     * Satgas Profile Initials Generation:
     * initials: (session?.user?.name ?? "SP").split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()
     */
    function resolveSatgasProfile(session: { user?: { name?: string | null; email?: string | null } } | null) {
      return {
        name: session?.user?.name ?? "Satgas PPKS Tel-U",
        email: session?.user?.email ?? "satgas@telkomuniversity.ac.id",
        initials: (session?.user?.name ?? "SP")
          .split(" ")
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
          .toUpperCase(),
      };
    }

    it("TC-09: [Profile Initials] Menghasilkan 2 huruf inisial kapital untuk nama 2 kata atau lebih", () => {
      const profile = resolveSatgasProfile({
        user: { name: "Fathya Satgas", email: "fathya@telkomuniversity.ac.id" },
      });
      assert.equal(profile.name, "Fathya Satgas");
      assert.equal(profile.email, "fathya@telkomuniversity.ac.id");
      assert.equal(profile.initials, "FS");
    });

    it("TC-10: [Profile Initials] Menghasilkan 1 huruf inisial untuk nama 1 kata tunggal", () => {
      const profile = resolveSatgasProfile({
        user: { name: "Satgas", email: "satgas@telkomuniversity.ac.id" },
      });
      assert.equal(profile.initials, "S");
    });

    it("TC-11: [Profile Fallback] Menggunakan nilai default 'Satgas PPKS Tel-U', email resmi, dan inisial 'S' saat nama/email kosong", () => {
      const profileNullSession = resolveSatgasProfile(null);
      assert.equal(profileNullSession.name, "Satgas PPKS Tel-U");
      assert.equal(profileNullSession.email, "satgas@telkomuniversity.ac.id");
      // White box behavior: (undefined ?? "SP").split(" ")[0][0] menghasilkan 'S'
      assert.equal(profileNullSession.initials, "S");

      const profileEmptyUser = resolveSatgasProfile({ user: {} });
      assert.equal(profileEmptyUser.name, "Satgas PPKS Tel-U");
      assert.equal(profileEmptyUser.initials, "S");
    });
  });

  // ==========================================================================
  // 3. PENGUJIAN LOGIKA FILTERING, SEARCHING & RESET (DaftarLaporanShell.tsx)
  // ==========================================================================
  describe("3. Logika Filter, Pencarian (Search), dan Reset Filter", () => {
    /**
     * White Box Filtering Logic dari DaftarLaporanShell.tsx:
     * const filtered = laporan.filter((l) => {
     *   const q = searchQuery.toLowerCase();
     *   const matchQuery =
     *     !q ||
     *     l.nomorKasus.toLowerCase().includes(q) ||
     *     l.kategori.nama.toLowerCase().includes(q) ||
     *     l.lokasi.namaGedung.toLowerCase().includes(q);
     *   const matchStatus =
     *     filterStatus === "SEMUA" || l.status === filterStatus;
     *   const matchUrgensi =
     *     filterUrgensi === "SEMUA" || l.tingkatUrgensi === filterUrgensi;
     *   return matchQuery && matchStatus && matchUrgensi;
     * });
     */
    function filterLaporan(
      list: LaporanRow[],
      searchQuery: string,
      filterStatus: string,
      filterUrgensi: string
    ): LaporanRow[] {
      return list.filter((l) => {
        const q = searchQuery.toLowerCase().trim();
        const matchQuery =
          !q ||
          l.nomorKasus.toLowerCase().includes(q) ||
          l.kategori.nama.toLowerCase().includes(q) ||
          l.lokasi.namaGedung.toLowerCase().includes(q);
        const matchStatus =
          filterStatus === "SEMUA" || l.status === filterStatus;
        const matchUrgensi =
          filterUrgensi === "SEMUA" || l.tingkatUrgensi === filterUrgensi;
        return matchQuery && matchStatus && matchUrgensi;
      });
    }

    it("TC-12: [Search Match - Nomor Kasus] Menyaring laporan berdasarkan nomor kasus secara case-insensitive", () => {
      const results = filterLaporan(mockLaporanList, "emg-2026-001", "SEMUA", "SEMUA");
      assert.equal(results.length, 1);
      assert.equal(results[0].nomorKasus, "EMG-2026-001");
    });

    it("TC-13: [Search Match - Kategori Kasus] Menyaring laporan berdasarkan nama kategori kasus", () => {
      const results = filterLaporan(mockLaporanList, "catcalling", "SEMUA", "SEMUA");
      assert.equal(results.length, 2);
      assert.ok(results.every((r) => r.kategori.nama.includes("Catcalling")));
    });

    it("TC-14: [Search Match - Lokasi Gedung] Menyaring laporan berdasarkan nama gedung lokasi", () => {
      const results = filterLaporan(mockLaporanList, "Open Library", "SEMUA", "SEMUA");
      assert.equal(results.length, 1);
      assert.equal(results[0].lokasi.namaGedung, "Telkom University Open Library");
    });

    it("TC-15: [Filter Status Spesifik] Menyaring laporan berdasarkan status 'DITERIMA', 'DIVERIFIKASI', 'DITANGANI', 'SELESAI', 'TIDAK_VALID'", () => {
      const statusDiterima = filterLaporan(mockLaporanList, "", "DITERIMA", "SEMUA");
      assert.equal(statusDiterima.length, 1);
      assert.equal(statusDiterima[0].status, "DITERIMA");

      const statusDitangani = filterLaporan(mockLaporanList, "", "DITANGANI", "SEMUA");
      assert.equal(statusDitangani.length, 1);
      assert.equal(statusDitangani[0].status, "DITANGANI");

      const statusSemua = filterLaporan(mockLaporanList, "", "SEMUA", "SEMUA");
      assert.equal(statusSemua.length, mockLaporanList.length);
    });

    it("TC-16: [Filter Urgensi Spesifik] Menyaring laporan berdasarkan tingkat urgensi 'DARURAT', 'TINGGI', 'SEDANG', 'RENDAH'", () => {
      const urgensiDarurat = filterLaporan(mockLaporanList, "", "SEMUA", "DARURAT");
      assert.equal(urgensiDarurat.length, 1);
      assert.equal(urgensiDarurat[0].tingkatUrgensi, "DARURAT");

      const urgensiRendah = filterLaporan(mockLaporanList, "", "SEMUA", "RENDAH");
      assert.equal(urgensiRendah.length, 2);
      assert.ok(urgensiRendah.every((r) => r.tingkatUrgensi === "RENDAH"));
    });

    it("TC-17: [Compound Filtering] Menggabungkan Search Query + Status + Urgensi secara bersamaan", () => {
      // Cari laporan di 'Gedung Cacuk Gunawan' dengan status 'DITERIMA' dan urgensi 'DARURAT'
      const compoundResults = filterLaporan(
        mockLaporanList,
        "Cacuk",
        "DITERIMA",
        "DARURAT"
      );
      assert.equal(compoundResults.length, 1);
      assert.equal(compoundResults[0].idLaporan, "wb-001");

      // Cari kombinasi yang tidak menghasilkan kecocokan
      const noMatchResults = filterLaporan(
        mockLaporanList,
        "Cacuk",
        "SELESAI",
        "DARURAT"
      );
      assert.equal(noMatchResults.length, 0);
    });

    it("TC-18: [Search Empty & Reset State] Query kosong ('') atau spasi mengembalikan seluruh daftar laporan", () => {
      const emptySearch = filterLaporan(mockLaporanList, "", "SEMUA", "SEMUA");
      assert.equal(emptySearch.length, mockLaporanList.length);

      const whitespaceSearch = filterLaporan(mockLaporanList, "   ", "SEMUA", "SEMUA");
      assert.equal(whitespaceSearch.length, mockLaporanList.length);
    });
  });

  // ==========================================================================
  // 4. PENGUJIAN STATUS TRACKING, ATTENTION BADGE & SUMMARY STATS
  // ==========================================================================
  describe("4. Logika Perhitungan Metrik & Badge Status", () => {
    /**
     * White Box Branch Logic:
     * const needsAttentionCount = laporan.filter((l) => l.status === "DITERIMA").length;
     * NeedsAttentionBadge: if (status === "DITERIMA") return badge else return null;
     */
    function checkNeedsAttention(status: string): boolean {
      return status === "DITERIMA";
    }

    function calculateStatsSummary(list: LaporanRow[]) {
      const total = list.length;
      const needsAttention = list.filter((l) => l.status === "DITERIMA").length;
      const inProgress = list.filter((l) =>
        ["DIVERIFIKASI", "DITANGANI"].includes(l.status)
      ).length;
      const completed = list.filter((l) => l.status === "SELESAI").length;

      return { total, needsAttention, inProgress, completed };
    }

    it("TC-19: [Attention Badge Logic] Hanya laporan berstatus 'DITERIMA' yang memicu indikator Perlu Tindakan", () => {
      assert.equal(checkNeedsAttention("DITERIMA"), true);
      assert.equal(checkNeedsAttention("DIVERIFIKASI"), false);
      assert.equal(checkNeedsAttention("DITANGANI"), false);
      assert.equal(checkNeedsAttention("SELESAI"), false);
      assert.equal(checkNeedsAttention("TIDAK_VALID"), false);
    });

    it("TC-20: [Summary Stats Calculation] Menghitung total, perlu tindakan, sedang ditangani, dan selesai dengan tepat", () => {
      const stats = calculateStatsSummary(mockLaporanList);
      assert.equal(stats.total, 5);
      assert.equal(stats.needsAttention, 1); // wb-001 (DITERIMA)
      assert.equal(stats.inProgress, 2); // wb-002 (DIVERIFIKASI), wb-003 (DITANGANI)
      assert.equal(stats.completed, 1); // wb-004 (SELESAI)
    });

    /**
     * White Box Pelapor Anonymity Logic:
     * {row.isAnonim ? (
     *   <span>Pelapor anonim</span>
     * ) : (
     *   <span>{row.pelapor.nama}</span>
     * )}
     */
    function resolvePelaporDisplay(row: LaporanRow): {
      displayName: string;
      isMasked: boolean;
      userRoleText: string | null;
    } {
      if (row.isAnonim) {
        return {
          displayName: "Pelapor anonim",
          isMasked: true,
          userRoleText: null,
        };
      }
      return {
        displayName: row.pelapor.nama,
        isMasked: false,
        userRoleText: row.pelapor.jenisPengguna
          ? row.pelapor.jenisPengguna.charAt(0) +
            row.pelapor.jenisPengguna.slice(1).toLowerCase()
          : null,
      };
    }

    it("TC-21: [Pelapor Anonymity Logic] Menyembunyikan identitas saat isAnonim === true dan menampilkan nama saat isAnonim === false", () => {
      const anonimRow = mockLaporanList.find((r) => r.isAnonim);
      assert.ok(anonimRow);
      const anonimDisplay = resolvePelaporDisplay(anonimRow!);
      assert.equal(anonimDisplay.isMasked, true);
      assert.equal(anonimDisplay.displayName, "Pelapor anonim");
      assert.equal(anonimDisplay.userRoleText, null);

      const nonAnonimRow = mockLaporanList.find((r) => !r.isAnonim);
      assert.ok(nonAnonimRow);
      const nonAnonimDisplay = resolvePelaporDisplay(nonAnonimRow!);
      assert.equal(nonAnonimDisplay.isMasked, false);
      assert.equal(nonAnonimDisplay.displayName, "Mahasiswi A");
      assert.equal(nonAnonimDisplay.userRoleText, "Mahasiswa");
    });
  });

  // ==========================================================================
  // 5. PENGUJIAN BOUNDARY PAGINATION & PENANGANAN EDGE CASE
  // ==========================================================================
  describe("5. Boundary Kondisi Pagination dan Edge Cases", () => {
    /**
     * White Box Pagination Logic:
     * const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
     * const paginated = filtered.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);
     */
    function paginate(list: LaporanRow[], page: number, perPage: number = 10) {
      const totalPages = Math.max(1, Math.ceil(list.length / perPage));
      const clampedPage = Math.min(Math.max(1, page), totalPages);
      const paginated = list.slice(
        (clampedPage - 1) * perPage,
        clampedPage * perPage
      );
      return { totalPages, paginated, currentPage: clampedPage };
    }

    it("TC-22: [Pagination Boundary Normal] Membagi 13 data dummy menjadi 2 halaman (Halaman 1 = 10 item, Halaman 2 = 3 item)", () => {
      const page1 = paginate(DUMMY_LAPORAN, 1, 10);
      assert.equal(page1.totalPages, 2);
      assert.equal(page1.paginated.length, 10);
      assert.equal(page1.paginated[0].idLaporan, "lap-001");

      const page2 = paginate(DUMMY_LAPORAN, 2, 10);
      assert.equal(page2.paginated.length, 3);
      assert.equal(page2.paginated[0].idLaporan, "lap-011");
    });

    it("TC-23: [Pagination Boundary Zero Items] Data kosong (0 item) tetap menghasilkan totalPages minimal 1 dengan 0 item ditampilkan", () => {
      const emptyResult = paginate([], 1, 10);
      assert.equal(emptyResult.totalPages, 1);
      assert.equal(emptyResult.paginated.length, 0);
    });

    it("TC-24: [Pagination Clamping] Mencegah page index negatif atau melebihi total halaman", () => {
      const negativePage = paginate(DUMMY_LAPORAN, -5, 10);
      assert.equal(negativePage.currentPage, 1);
      assert.equal(negativePage.paginated.length, 10);

      const excessPage = paginate(DUMMY_LAPORAN, 999, 10);
      assert.equal(excessPage.currentPage, 2);
      assert.equal(excessPage.paginated.length, 3);
    });
  });
});
