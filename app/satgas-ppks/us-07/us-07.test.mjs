import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { dirname, resolve, sep, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";
import { demoRecordings, mp4Seconds } from "./provision-demo.mjs";
import { fixtureManifest, installFixtures } from "./install-demo-fixtures.mjs";
import { createHash } from "node:crypto";

const root = dirname(fileURLToPath(import.meta.url));
const repo = resolve(root, "../../..");
const require = createRequire(import.meta.url);
const records = [
  { idRekaman: "a1", cctvId: "a", waktuMulai: new Date("2026-12-06T12:30:00Z"), waktuAkhir: new Date("2026-12-06T12:32:00Z"), isSimulasi: true },
  { idRekaman: "a2", cctvId: "a", waktuMulai: new Date("2026-12-06T12:35:00Z"), waktuAkhir: new Date("2026-12-06T12:36:00Z"), isSimulasi: true },
  { idRekaman: "b1", cctvId: "b", waktuMulai: new Date("2026-12-06T12:30:00Z"), waktuAkhir: new Date("2026-12-06T12:32:00Z"), isSimulasi: true },
];

// Evaluate the real player component, commit its JSX src/ref once, then replay
// its actual effect setup/cleanup without recommitting unchanged React props.
// The media element is a mock: this tests lifecycle, not browser decoding.
function playerHarness(item) {
  const effects = [], attributes = new Map(), calls = [];
  const node = {
    currentTime: 0,
    setAttribute(name, value) { attributes.set(name, value); calls.push(["set", name, value]); },
    getAttribute(name) { return attributes.get(name) ?? null; },
    removeAttribute(name) { attributes.delete(name); calls.push(["remove", name]); },
    pause() { calls.push(["pause"]); },
    load() { calls.push(["load", this.getAttribute("src")]); },
  };
  const ref = { current: null };
  const hooks = { useRef: () => ref, useState: (initial) => [initial, () => {}], useEffect: (setup, dependencies) => effects.push({ setup, dependencies }) };
  const compiledModule = { exports: {} };
  const filename = resolve(root, "recording-workspace.tsx");
  const code = ts.transpileModule(readFileSync(filename, "utf8"), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  } }).outputText;
  const scopedRequire = (name) => {
    if (name === "react") return hooks;
    if (name === "react/jsx-runtime") return require(name);
    if (name === "next/navigation") return { useRouter: () => ({ push: () => {} }) };
    if (name === "../components/icons") return {};
    if (name === "./camera-demo-panel") return { __esModule: true, default: () => null };
    if (name === "./contracts" || name === "./recording-state" || name === "./capture-policy") return harness().load(name.slice(2) + ".ts");
    throw new Error("Unexpected player import");
  };
  vm.runInNewContext(code + "\nexports.testPlayer = RecordingPlayer;", { module: compiledModule, exports: compiledModule.exports, require: scopedRequire, URLSearchParams, Date });
  const tree = compiledModule.exports.testPlayer({ item, laporanId: "us06-demo-laporan-a" });
  const video = tree.props.children.find((child) => child?.type === "video");
  assert.ok(video?.props.controls && video.props.preload === "metadata");
  node.setAttribute("src", video.props.src);
  video.props.ref.current = node;
  assert.equal(effects.length, 1);
  return { node, calls, source: video.props.src, setup: effects[0].setup };
}

test("player restores its source after setup -> cleanup -> setup (development Strict Mode)", () => {
  const h = playerHarness({ ...records[0], idRekaman: "us07-demo-a1-1" });
  const cleanup = h.setup();
  assert.equal(h.node.getAttribute("src"), h.source);
  cleanup();
  const finalCleanup = h.setup();
  assert.equal(h.node.getAttribute("src"), h.source, "Strict Mode replay must leave the selected video source attached");
  finalCleanup();
  assert.equal(h.node.getAttribute("src"), null);
});

test("switching 19:30 -> 19:35 releases the old player and preserves the new source after replay", () => {
  const first = playerHarness({ ...records[0], idRekaman: "us07-demo-a1-1" });
  const firstCleanup = first.setup();
  firstCleanup(); const unmountFirst = first.setup();
  unmountFirst();
  const second = playerHarness({ ...records[1], idRekaman: "us07-demo-a1-2" });
  const secondCleanup = second.setup(); secondCleanup();
  const unmountSecond = second.setup();
  assert.equal(second.node.getAttribute("src"), "/api/satgas-ppks/monitoring-cctv/rekaman/us07-demo-a1-2/video?laporanId=us06-demo-laporan-a");
  assert.notEqual(second.source, first.source);
  assert.equal(first.node.getAttribute("src"), null);
  assert.ok(first.calls.some(([name]) => name === "pause"));
  // Old cleanup retains its own element, even after a new player is mounted.
  unmountFirst();
  assert.equal(second.node.getAttribute("src"), second.source);
  unmountSecond();
  assert.equal(second.node.getAttribute("src"), null);
});

function evidencePlaceholder(selected, hasContext = true) {
  const state = { filters: { tanggal: "", mulai: "", akhir: "" }, request: 1, phase: "ready", items: selected ? [records[0]] : [], selectedId: selected ? "a1" : null };
  const compiledModule = { exports: {} };
  const pushes = [];
  const scopedRequire = (name) => {
    if (name === "react") return { useReducer: () => [state, () => {}], useRef: () => ({ current: null }), useEffect: () => {}, useState: (initial) => [initial, () => {}] };
    if (name === "react/jsx-runtime") return require(name);
    if (name === "next/navigation") return { useRouter: () => ({ push: (url) => pushes.push(url) }) };
    if (name === "../components/icons") return { FolderOpen: "svg", ShieldCheck: "svg", Video: "svg" };
    if (name === "./camera-demo-panel") return { __esModule: true, default: () => null };
    if (["./contracts", "./recording-state", "./capture-policy"].includes(name)) return harness().load(name.slice(2) + ".ts");
    throw new Error("Unexpected UI import");
  };
  const code = ts.transpileModule(readFileSync(resolve(root, "recording-workspace.tsx"), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  vm.runInNewContext(code, { module: compiledModule, exports: compiledModule.exports, require: scopedRequire, URLSearchParams, Date });
  const context = hasContext ? { laporanId: "case-a", cctvId: "a", nomorKasus: "SYNTHETIC", kodeKamera: "SIM-A", namaGedung: "Synthetic", area: "Synthetic" } : null;
  const tree = compiledModule.exports.default({ context, children: null });
  function nodes(node) {
    if (!node || typeof node !== "object") return [];
    return [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
  }
  const section = nodes(tree).find((node) => node.type === "section" && node.props["aria-label"] === "Informasi rekaman terpilih");
  return { button: nodes(section).find((node) => node.type === "button" && [node.props.children].flat().includes("Tandai sebagai Bukti")), pushes };
}
test("evidence button navigates to evidence management with selected recording context", () => {
  const { button, pushes } = evidencePlaceholder(true);
  assert.ok(button); assert.equal(button.props.type, "button"); assert.equal(button.props.disabled, undefined);
  assert.equal(typeof button.props.onClick, "function"); assert.equal(button.props.href, undefined);
  assert.match(button.props.className, /bg-\[#107b73\]/);
  button.props.onClick();
  assert.equal(pushes.length, 1);
  assert.match(pushes[0], /^\/satgas-ppks\/pengelolaan-bukti\?/);
  assert.match(pushes[0], /nomorKasus=SYNTHETIC/);
  assert.match(pushes[0], /idRekaman=a1/);
});
test("evidence placeholder is absent before selecting a recording or when case context is gone", () => {
  assert.equal(evidencePlaceholder(false).button, undefined);
  assert.equal(evidencePlaceholder(true, false).button, undefined);
});

function harness(options = {}) {
  const calls = [], cache = new Map();
  const db = {
    satgasPPKS: { findUnique: async (args) => { calls.push(["account", args]); return options.missingAccount ? null : { nama: "Synthetic", idSatgasPPKS: "session-user" }; } },
    laporan: { findUnique: async () => options.noReport ? null : { lokasiId: "loc-a" } },
    cCTV: { findUnique: async () => options.noCamera ? null : { lokasiId: options.wrongLocation ? "loc-b" : "loc-a", isAktif: !options.inactive } },
    rekamanCCTV: {
      findMany: async (args) => {
        calls.push(["search", args]); if (options.failure) throw new Error("SYNTHETIC-DATABASE-SECRET");
        return records.filter((r) => r.cctvId === args.where.cctvId && r.waktuMulai < args.where.waktuMulai.lt && r.waktuAkhir > args.where.waktuAkhir.gt)
          .map((item) => ({ idRekaman: item.idRekaman, waktuMulai: item.waktuMulai, waktuAkhir: item.waktuAkhir, isSimulasi: item.isSimulasi }));
      },
      findUnique: async () => options.noRecording ? null : { cctvId: "a", fileUrl: "private://cctv/synthetic.mp4" },
    },
  };
  function load(file) {
    const absolute = resolve(root, file);
    assert.ok(absolute.startsWith(root + sep) || absolute.startsWith(resolve(root, "../us-06") + sep) || absolute.startsWith(resolve(repo, "app/api/satgas-ppks/monitoring-cctv/rekaman") + sep));
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const compiledModule = { exports: {} }; cache.set(absolute, compiledModule);
    function scopedRequire(name) {
      if (name === "@/lib/prisma") return { __esModule: true, default: db };
      if (name === "@/lib/auth") return { authOptions: {} };
      if (name === "@/lib/report-files") return { getReportUploadDirectory: () => options.storageRoot ?? "unused" };
      if (name === "next-auth") return { getServerSession: async () => options.anonymous ? null : { user: { id: "session-user", role: options.role ?? "SATGAS" } } };
      if (name === "next/server") return { NextResponse: { json: (body, init) => Response.json(body, init) } };
      if (name === "../media" && !options.realMedia) return { streamRecording: async (...args) => { calls.push(["file", args]); if (options.fileFailure) throw new Error("SYNTHETIC-FILE-PATH"); return new Response("synthetic-mp4", { headers: { "Content-Type": "video/mp4" } }); } };
      if (name.startsWith("@/app/satgas-ppks/us-07/")) return load(name.replace("@/app/satgas-ppks/us-07/", "") + ".ts");
      if (name.startsWith(".")) return load(resolve(dirname(absolute), name + ".ts"));
      if (name === "zod" || name.startsWith("node:")) return require(name);
      throw new Error("Unexpected module");
    }
    const code = ts.transpileModule(readFileSync(absolute, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
    vm.runInNewContext(code, { module: compiledModule, exports: compiledModule.exports, require: scopedRequire, URL, Date, Response, Headers, ReadableStream, Uint8Array, Buffer }, { filename: absolute });
    return compiledModule.exports;
  }
  return { load, calls,
    search: (patch = {}) => load("api/search.ts").GET(new Request("http://localhost/api?" + new URLSearchParams({ laporanId: "report-a", cctvId: "a", tanggal: "2026-12-06", mulai: "19:30", akhir: "19:36", ...patch }))),
    content: (method = "GET") => load("api/content.ts")[method](new Request("http://localhost/video?laporanId=report-a"), { params: Promise.resolve({ idRekaman: "a1" }) }),
  };
}
for (const [label, options, status] of [["anonymous", { anonymous: true }, 401], ["Pelapor", { role: "PELAPOR" }, 403], ["missing account", { missingAccount: true }, 403]]) {
  test(`search and video GET/HEAD reject ${label} before accessing recording/file`, async () => {
    for (const method of ["search", "GET", "HEAD"]) {
      const h = harness(options); const response = await (method === "search" ? h.search() : h.content(method));
      assert.equal(response.status, status); assert.ok(!h.calls.some(([c]) => c === "file" || c === "search"));
    }
  });
}
test("overlap finds recordings enclosing the entire search, camera isolation and UTC conversion", async () => {
  const h = harness(); const response = await h.search({ mulai: "19:30:20", akhir: "19:30:40" });
  const body = await response.json(); assert.deepEqual(body.data.items.map((r) => r.idRekaman), ["a1"]);
  const query = h.calls.find(([name]) => name === "search")[1];
  assert.equal(query.where.waktuMulai.lt.toISOString(), "2026-12-06T12:30:40.000Z");
  assert.equal(query.where.waktuAkhir.gt.toISOString(), "2026-12-06T12:30:20.000Z");
  assert.equal(query.select.fileUrl, undefined);
});
for (const [start, end, expected] of [["19:29", "19:31", ["a1"]], ["19:31", "19:33", ["a1"]], ["19:32", "19:35", []], ["20:00", "20:05", []], ["19:30", "19:36", ["a1", "a2"]]]) {
  test(`intersection ${start}-${end}`, async () => assert.deepEqual((await (await harness().search({ mulai: start, akhir: end })).json()).data.items.map((r) => r.idRekaman), expected));
}
for (const patch of [{ mulai: "19:40", akhir: "19:30" }, { mulai: "19:30", akhir: "19:30" }, { tanggal: "2026-02-30" }, { tanggal: "" }, { mulai: "25:00" }, { akhir: "" }]) {
  test(`invalid range rejected before query: ${JSON.stringify(patch)}`, async () => {
    const h = harness(); assert.equal((await h.search(patch)).status, 400); assert.ok(!h.calls.some(([c]) => c === "search"));
  });
}
test("camera from another location or inactive camera is rejected for search and playback", async () => {
  for (const options of [{ wrongLocation: true }, { inactive: true }]) { const h = harness(options); assert.equal((await h.search()).status, 403); assert.equal((await h.content()).status, 403); }
});
test("missing report, camera or recording never serves a file", async () => {
  for (const options of [{ noReport: true }, { noCamera: true }, { noRecording: true }]) { const h = harness(options); assert.equal((await h.content()).status, 404); assert.ok(!h.calls.some(([c]) => c === "file")); }
});
test("internal DB and file errors do not expose secrets or storage paths", async () => {
  const db = await harness({ failure: true }).search(); assert.equal(db.status, 500); assert.ok(!(await db.text()).includes("SYNTHETIC"));
  const file = await harness({ fileFailure: true }).content(); assert.equal(file.status, 404); assert.ok(!(await file.text()).includes("SYNTHETIC"));
});
test("WIB formatting is independent of machine timezone", () => assert.match(harness().load("contracts.ts").formatWib("2026-12-06T12:30:00.000Z"), /19[.:]30[.:]00/));
test("filter change clears selected playback and ignores a stale search success or failure", () => {
  const { recordingReducer: r, initialRecordingState: initial } = harness().load("recording-state.ts");
  let state = r(initial, { type: "search", request: 1 });
  state = r(state, { type: "loaded", request: 1, items: records });
  state = r(state, { type: "select", id: "a1" }); assert.equal(state.selectedId, "a1");
  state = r(state, { type: "filter", field: "mulai", value: "20:00" });
  assert.equal(state.selectedId, null); assert.equal(state.items.length, 0);
  assert.equal(r(state, { type: "loaded", request: 1, items: records }), state);
  assert.equal(r(state, { type: "failed", request: 1 }), state);
  const newer = r(state, { type: "search", request: 3 }); assert.equal(r(newer, { type: "loaded", request: 1, items: records }), newer);
});
test("only search results can be selected; invalid search and failed search are distinct", () => {
  const { recordingReducer: r, initialRecordingState: initial } = harness().load("recording-state.ts");
  assert.equal(r(initial, { type: "select", id: "other" }), initial);
  assert.equal(r(initial, { type: "invalid", request: 1 }).phase, "invalid");
  assert.equal(r(r(initial, { type: "search", request: 1 }), { type: "failed", request: 1 }).phase, "error");
});
test("integration keys reset US07 for case/camera changes and dispose old video", () => {
  const integration = readFileSync(resolve(root, "../us-06/monitoring-client.tsx"), "utf8");
  assert.match(integration, /RecordingWorkspace key=\{`\$\{generation\}:\$\{state.selectedId/);
  const player = readFileSync(resolve(root, "recording-workspace.tsx"), "utf8");
  assert.match(player, /node.pause\(\); node.removeAttribute\("src"\); node.load\(\)/);
});
test("byte ranges, suffix ranges and invalid requests", () => {
  const { byteRange } = harness({ realMedia: true }).load("media.ts");
  for (const [header, start, end] of [[null, 0, 99], ["bytes=0-9", 0, 9], ["bytes=50-", 50, 99], ["bytes=-10", 90, 99], ["bytes=0-999", 0, 99]]) {
    assert.equal(byteRange(header, 100).start, start); assert.equal(byteRange(header, 100).end, end);
  }
  for (const header of ["bytes=100-", "bytes=9-1", "bytes=-0", "bytes=0-2,4-6", "nonsense"]) assert.equal(byteRange(header, 100), null);
});
test("real file streaming supports seek/HEAD, rejects path traversal, and uses private no-store", async () => {
  const dir = await mkdtemp(join(tmpdir(), "us07-media-test-"));
  try {
    await mkdir(join(dir, "cctv")); await writeFile(join(dir, "cctv", "synthetic.mp4"), Buffer.from("0123456789"));
    const { streamRecording } = harness({ realMedia: true, storageRoot: dir }).load("media.ts");
    const r = await streamRecording("private://cctv/synthetic.mp4", "bytes=3-5", false);
    assert.equal(r.status, 206); assert.equal(await r.text(), "345"); assert.equal(r.headers.get("content-range"), "bytes 3-5/10"); assert.match(r.headers.get("cache-control"), /no-store/);
    const head = await streamRecording("private://cctv/synthetic.mp4", null, true); assert.equal(await head.text(), ""); assert.equal(head.headers.get("content-length"), "10");
    assert.equal((await streamRecording("private://cctv/synthetic.mp4", "bytes=50-", false)).status, 416);
    await assert.rejects(() => streamRecording("private://cctv/../../secret.mp4", null, false));
  } finally { assert.ok(resolve(dir).startsWith(resolve(tmpdir()) + sep + "us07-media-test-")); await rm(dir, { recursive: true, force: true }); }
});
test("actual demo MP4 durations match catalog periods", { skip: !demoRecordings.every((item) => existsSync(resolve(repo, ".private-uploads/cctv", item.filename))) }, async () => {
  assert.equal(demoRecordings.length, 4);
  for (const item of demoRecordings) assert.equal(mp4Seconds(readFileSync(resolve(repo, ".private-uploads/cctv", item.filename))), item.durationSeconds);
});
test("official versioned fixtures have approved hashes, sizes and durations without private runtime media", () => {
  assert.equal(fixtureManifest.length, 4);
  for (const item of fixtureManifest) {
    const bytes = readFileSync(resolve(root, "fixtures", item.filename));
    assert.equal(bytes.length, item.bytes); assert.equal(createHash("sha256").update(bytes).digest("hex"), item.sha256);
    assert.equal(mp4Seconds(bytes), item.durationSeconds);
    assert.ok(demoRecordings.some((recording) => recording.filename === item.filename && recording.durationSeconds === item.durationSeconds));
  }
});
test("fixture installer dry-run is read-only and repeat apply preserves identical files", async () => {
  const dir = await mkdtemp(join(tmpdir(), "us07-fixture-test-"));
  try {
    const destination = join(dir, "cctv");
    const dry = await installFixtures(destination); assert.equal(dry.pending, 4); assert.equal(existsSync(destination), false);
    assert.equal((await installFixtures(destination, true)).copied, 4);
    const again = await installFixtures(destination, true); assert.equal(again.copied, 0); assert.equal(again.existing, 4);
  } finally { assert.ok(resolve(dir).startsWith(resolve(tmpdir()) + sep + "us07-fixture-test-")); await rm(dir, { recursive: true, force: true }); }
});
test("fixture installer stops on conflict before copying other files and never overwrites", async () => {
  const dir = await mkdtemp(join(tmpdir(), "us07-fixture-conflict-"));
  try {
    await writeFile(join(dir, fixtureManifest[0].filename), "existing synthetic conflict");
    await assert.rejects(() => installFixtures(dir, true));
    assert.equal(readFileSync(join(dir, fixtureManifest[0].filename), "utf8"), "existing synthetic conflict");
    assert.equal(existsSync(join(dir, fixtureManifest[1].filename)), false);
  } finally { assert.ok(resolve(dir).startsWith(resolve(tmpdir()) + sep + "us07-fixture-conflict-")); await rm(dir, { recursive: true, force: true }); }
});
