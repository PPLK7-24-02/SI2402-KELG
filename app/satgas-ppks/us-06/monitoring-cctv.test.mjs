import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";
import { demoPlan, provision, validateTarget } from "./provision-demo.mjs";
import * as legacyProvisioning from "../../../prisma/provision-us06-demo.mjs";
import { hostname } from "node:os";

const root = dirname(fileURLToPath(import.meta.url));
const repo = resolve(root, "../../..");
const require = createRequire(import.meta.url);
const api = resolve(repo, "app/api/satgas-ppks/monitoring-cctv");

function harness(options = {}) {
  const calls = [];
  const db = {
    satgasPPKS: { findUnique: async (args) => { calls.push(["account", args]); return options.missingAccount ? null : { idSatgasPPKS: "session-satgas", nama: "Synthetic" }; } },
    laporan: {
      findMany: async (args) => { calls.push(["cases", args]); return options.cases ?? []; },
      findUnique: async (args) => { calls.push(["case", args]); return options.report === undefined ? report("a") : options.report; },
    },
    cCTV: { findMany: async (args) => { calls.push(["cameras", args]); if (options.failure) throw new Error("database-password-SYNTHETIC"); return options.cameras ?? []; } },
  };
  const cache = new Map();
  function load(path) {
    const file = resolve(root, path);
    assert.ok(file.startsWith(root + sep) || file.startsWith(api + sep));
    if (cache.has(file)) return cache.get(file).exports;
    const compiledModule = { exports: {} }; cache.set(file, compiledModule);
    const compiled = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
    } }).outputText;
    function scopedRequire(name) {
      if (name === "@/lib/prisma") return { __esModule: true, default: db };
      if (name === "@/lib/auth") return { authOptions: {} };
      if (name === "next-auth") return { getServerSession: async () => options.session === null ? null : { user: { id: "session-satgas", role: options.role ?? "SATGAS" } } };
      if (name === "next/server") return { NextResponse: { json: (body, init) => Response.json(body, init) } };
      if (name.startsWith("@/app/satgas-ppks/us-06/")) return load(name.replace("@/app/satgas-ppks/us-06/", "") + ".ts");
      if (name.startsWith(".")) return load(resolve(dirname(file), name + ".ts"));
      if (name === "zod") return require(name);
      throw new Error("Unexpected module in offline harness");
    }
    vm.runInNewContext(compiled, { module: compiledModule, exports: compiledModule.exports, require: scopedRequire, URL, URLSearchParams, Response, console }, { filename: file });
    return compiledModule.exports;
  }
  const cameraGet = () => load(resolve(api, "kasus/[idLaporan]/kamera/route.ts")).GET(new Request("http://localhost/api"), { params: Promise.resolve({ idLaporan: options.id ?? "a" }) });
  const casesGet = (query = "") => load(resolve(api, "kasus/route.ts")).GET(new Request(`http://localhost/api${query}`));
  return { calls, load, cameraGet, casesGet };
}
const report = (id, locationId = "location-a") => ({ idLaporan: id, nomorKasus: `SS-${id}`, detailLokasi: "Context only", lokasi: { idLokasi: locationId, namaGedung: "Synthetic", area: "Synthetic" } });
const data = (id = "a", cameras = [{ idCCTV: "cam-a", kodeKamera: "SIM-A", posisi: "Synthetic" }]) => ({ laporan: { idLaporan: id, nomorKasus: `SS-${id}`, detailLokasi: "" }, lokasi: report(id).lokasi, mapping: "MAPPED", cameras });

test("legacy API entry points use the exact US06 handlers without duplicating logic", () => {
  const h = harness();
  assert.equal(h.load(resolve(api, "kasus/route.ts")).GET, h.load("api/cases.ts").GET);
  assert.equal(h.load(resolve(api, "kasus/[idLaporan]/kamera/route.ts")).GET, h.load("api/cameras.ts").GET);
});
test("legacy provisioning path exports the same functions without executing provisioning on import", () => {
  assert.equal(legacyProvisioning.demoPlan, demoPlan);
  assert.equal(legacyProvisioning.provision, provision);
  assert.equal(legacyProvisioning.validateTarget, validateTarget);
});

for (const [label, options, expected] of [["anonymous", { session: null }, 401], ["Pelapor", { role: "PELAPOR" }, 403], ["missing Satgas account", { missingAccount: true }, 403]]) {
  test(`both APIs reject ${label} before reading case/camera data`, async () => {
    for (const method of ["cameraGet", "casesGet"]) {
      const h = harness(options); const response = await h[method]();
      assert.equal(response.status, expected);
      assert.equal((await response.json()).success, false);
      assert.ok(!h.calls.some(([name]) => ["cases", "case", "cameras"].includes(name)));
    }
  });
}
test("session ID is used to validate the actual Satgas account", async () => {
  const h = harness(); await h.casesGet();
  assert.equal(h.calls[0][1].where.idSatgasPPKS, "session-satgas");
});
test("case listing returns numbers only, searches and paginates deterministically", async () => {
  const h = harness({ cases: Array.from({ length: 26 }, (_, i) => ({ idLaporan: String(i), nomorKasus: `SS-${i}` })) });
  const response = await h.casesGet("?q=SS&cursor=previous"); const body = await response.json();
  assert.equal(body.data.items.length, 25); assert.equal(body.data.nextCursor, "24");
  const query = h.calls.find(([name]) => name === "cases")[1];
  assert.deepEqual(JSON.parse(JSON.stringify(query.select)), { idLaporan: true, nomorKasus: true });
  assert.equal(query.where.nomorKasus.contains, "SS"); assert.equal(query.cursor.idLaporan, "previous"); assert.equal(query.take, 26);
  assert.match(response.headers.get("cache-control"), /no-store/);
});
for (const query of ["?q=a&q=b", "?ownerId=attacker", `?q=${"x".repeat(101)}`, "?cursor="]) {
  test(`invalid case search is rejected: ${query.slice(0, 30)}`, async () => assert.equal((await harness().casesGet(query)).status, 400));
}
test("camera query filters active cameras by the case's structured location, no stream URL or PII", async () => {
  const h = harness({ cameras: data().cameras }); const response = await h.cameraGet(); const body = await response.json();
  assert.equal(body.data.mapping, "MAPPED"); assert.equal(body.data.laporan.detailLokasi, "Context only");
  const query = h.calls.find(([name]) => name === "cameras")[1];
  assert.deepEqual(JSON.parse(JSON.stringify(query.where)), { lokasiId: "location-a", isAktif: true });
  assert.deepEqual(JSON.parse(JSON.stringify(query.select)), { idCCTV: true, kodeKamera: true, posisi: true });
  assert.ok(!JSON.stringify(body).includes("streamUrl"));
});
for (const location of [null, { idLokasi: "lok-emergency-unknown", namaGedung: "Unknown", area: "Unknown" }]) {
  test(`unknown/missing location is distinct from empty cameras (${location?.idLokasi ?? "null"})`, async () => {
    const h = harness({ report: { ...report("a"), lokasi: location } }); const body = await (await h.cameraGet()).json();
    assert.equal(body.data.mapping, "UNMAPPED"); assert.equal(body.data.cameras.length, 0);
    assert.ok(!h.calls.some(([name]) => name === "cameras"));
  });
}
test("mapped location without cameras is MAPPED with an empty list", async () => assert.equal((await (await harness().cameraGet()).json()).data.mapping, "MAPPED"));
test("missing case returns 404", async () => assert.equal((await harness({ report: null }).cameraGet()).status, 404));
test("invalid report ID is rejected", async () => assert.equal((await harness({ id: "x".repeat(31) }).cameraGet()).status, 400));
test("database failure is a generic JSON 500 with no internal details", async () => {
  const response = await harness({ failure: true }).cameraGet(); assert.equal(response.status, 500);
  assert.ok(!(await response.text()).includes("SYNTHETIC"));
});

function reducerHarness() { return harness().load("camera-state.ts"); }
test("choose camera, switch A to B: selection and old data clear immediately", () => {
  const { cameraReducer: r, initialCameraState: initial } = reducerHarness();
  let state = r(initial, { type: "case", id: "a" });
  state = r(state, { type: "loaded", caseId: "a", generation: state.generation, data: data() });
  state = r(state, { type: "choose", id: "cam-a" }); assert.equal(state.selectedId, "cam-a");
  state = r(state, { type: "case", id: "b" });
  assert.equal(state.selectedId, null); assert.equal(state.data, null); assert.equal(state.phase, "loading");
  const before = state;
  state = r(state, { type: "loaded", caseId: "a", generation: 1, data: data() }); assert.equal(state, before);
  state = r(state, { type: "loaded", caseId: "b", generation: state.generation, data: data("b", [{ idCCTV: "cam-b", kodeKamera: "B", posisi: "B" }]) });
  assert.equal(state.selectedId, null); assert.equal(r(state, { type: "choose", id: "cam-a" }), state);
});
test("A to B to A and retries reject old generations, including failures", () => {
  const { cameraReducer: r, initialCameraState: initial } = reducerHarness();
  let state = r(r(r(initial, { type: "case", id: "a" }), { type: "case", id: "b" }), { type: "case", id: "a" });
  assert.equal(r(state, { type: "loaded", caseId: "a", generation: 1, data: data() }), state);
  state = r(state, { type: "retry" });
  assert.equal(r(state, { type: "failed", caseId: "a", generation: 3 }), state);
  assert.equal(r(state, { type: "failed", caseId: "a", generation: 4 }).phase, "error");
});
test("mismatched response, loading selection, and empty reset stay safe", () => {
  const { cameraReducer: r, initialCameraState: initial } = reducerHarness();
  const state = r(initial, { type: "case", id: "a" });
  assert.equal(r(state, { type: "choose", id: "cam-a" }), state);
  assert.equal(r(state, { type: "loaded", caseId: "a", generation: 1, data: data("b") }).phase, "error");
  assert.equal(r(state, { type: "case", id: "" }).phase, "idle");
});
test("unmapped location never allows camera selection", () => {
  const { cameraReducer: r, initialCameraState: initial } = reducerHarness();
  let state = r(initial, { type: "case", id: "a" });
  state = r(state, { type: "loaded", caseId: "a", generation: 1, data: { ...data(), mapping: "UNMAPPED", cameras: [] } });
  assert.equal(r(state, { type: "choose", id: "cam-a" }), state);
});

const env = { DATABASE_HOST: "localhost", DATABASE_PORT: "3306", DATABASE_NAME: "safe_space", DATABASE_USER: "synthetic", DATABASE_PASSWORD: "synthetic", DATABASE_URL: "mysql://synthetic:synthetic@localhost:3306/safe_space" };
test("demo target guard accepts only the approved local runtime and CLI target", () => {
  assert.equal(validateTarget(env).database, "safe_space");
  for (const patch of [{ DATABASE_NAME: "other" }, { DATABASE_HOST: "remote.example" }, { DATABASE_PORT: "3307" }, { DATABASE_URL: "mysql://synthetic@localhost:3306/other" }, { DATABASE_USER: "" }]) {
    assert.throws(() => validateTarget({ ...env, ...patch }));
  }
});
test("demo plan is 2 A cameras, 1 B camera, empty C, fictitious cases and no streaming", () => {
  const cameras = demoPlan.filter((row) => row.table === "CCTV");
  assert.equal(cameras.filter((row) => row.values.lokasiId === "lok-us06-demo-a").length, 2);
  assert.equal(cameras.filter((row) => row.values.lokasiId === "lok-us06-demo-b").length, 1);
  assert.equal(cameras.filter((row) => row.values.lokasiId === "lok-us06-demo-c").length, 0);
  assert.ok(cameras.every((row) => row.values.streamUrl === ""));
  assert.equal(demoPlan.filter((row) => row.table === "Laporan").length, 4);
});
function demoConnection(options = {}) {
  const calls = [];
  return { calls, beginTransaction: async () => calls.push("begin"), commit: async () => calls.push("commit"), rollback: async () => calls.push("rollback"),
    query: async (sql) => {
      calls.push(sql);
      if (sql.startsWith("SELECT DATABASE")) return [{ db: "safe_space", serverHost: options.host ?? hostname(), port: 3306 }];
      if (sql.includes("information_schema")) return [...new Set(demoPlan.map((row) => row.table))].map((tableName) => ({ tableName, engine: "InnoDB" }));
      if (sql.startsWith("SELECT idLokasi")) return [{ namaGedung: "Lokasi Belum Diketahui", area: "Belum tersedia saat SOS dibuat." }];
      if (sql.startsWith("SELECT *")) {
        if (options.conflict) return [{ idKategori: "different" }];
        const entry = demoPlan.find((row) => sql.includes(`\`${row.table}\``) && !calls.some((item) => item === `seen-${row.values[row.id]}`));
        if (options.existing && entry) { calls.push(`seen-${entry.values[entry.id]}`); return [{ ...entry.values, passwordHash: "$2b$12$synthetic" }]; }
      }
      return [];
    },
  };
}
test("dry run rolls back without inserts; existing exact fixtures never insert/update", async () => {
  const empty = demoConnection(); assert.equal((await provision(empty, false)).planned, 13);
  assert.ok(empty.calls.includes("rollback")); assert.ok(!empty.calls.some((call) => call.startsWith("INSERT")));
  const existing = demoConnection({ existing: true }); assert.equal((await provision(existing, true)).inserted, 0);
  assert.ok(!existing.calls.some((call) => /^(INSERT|UPDATE|DELETE)/.test(call)));
});
test("conflict and wrong server stop before any insert", async () => {
  for (const options of [{ conflict: true }, { host: "wrong-server" }]) {
    const db = demoConnection(options); await assert.rejects(() => provision(db, true));
    assert.ok(!db.calls.some((call) => call.startsWith("INSERT")));
  }
});
