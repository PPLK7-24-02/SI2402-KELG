import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const root = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const key = "f8ed6ac3-0397-48de-921d-2d1f9b6bfedd";
const origin = "http://localhost:3000";
function harness(options = {}) {
  const calls = [], records = options.records ?? new Map(), cache = new Map();
  const account = { idSatgasPPKS: options.owner ?? "satgas-test", nama: "Synthetic" };
  const db = {
    satgasPPKS: { findUnique: async () => options.missingAccount ? null : account },
    laporan: { findUnique: async () => options.noReport ? null : { lokasiId: "lok-us06-demo-a" } },
    cCTV: { findUnique: async () => ({ lokasiId: options.wrongLocation ? "other" : "lok-us06-demo-a", isAktif: !options.inactive, kodeKamera: options.wrongCode ? "OTHER" : "SIM-US06-A-01" }) },
    rekamanCCTV: {
      findUnique: async ({ where }) => { if (options.unverifiable && calls.some(([c]) => c === "insert")) throw Error("Synthetic DB secret"); return records.get(where.idRekaman) ?? null; },
      create: async ({ data }) => {
        if (records.has(data.idRekaman)) throw Object.assign(new Error("Synthetic duplicate"), { code: "P2002" });
        calls.push(["insert", data]); records.set(data.idRekaman, data);
        if (options.lostAck || options.unverifiable) throw new Error("Synthetic ack lost");
        return data;
      },
    },
  };
  function load(file) {
    const absolute = resolve(root, file);
    assert.ok(absolute.startsWith(root + sep) || absolute.startsWith(resolve(root, "../us-06") + sep));
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const compiledModule = { exports: {} }; cache.set(absolute, compiledModule);
    const scopedRequire = (name) => {
      if (name === "@/lib/prisma") return { __esModule: true, default: db };
      if (name === "@/lib/auth") return { authOptions: {} };
      if (name === "next-auth") return { getServerSession: async () => options.anonymous ? null : { user: { id: account.idSatgasPPKS, role: options.role ?? "SATGAS" } } };
      if (name === "next/server") return { NextResponse: { json: (b, i) => Response.json(b, i) } };
      if (name === "@/lib/report-files") return { getReportUploadDirectory: () => options.storageRoot ?? "unused", validEmergencyMedia: (b, mime) => mime === "video/mp4" ? b.toString("ascii", 4, 8) === "ftyp" : b.subarray(0, 4).equals(Buffer.from([26, 69, 223, 163])) };
      if (name === "../capture-storage" && !options.realStorage) return { saveCapture: async (_bytes, id, digest, mime) => { calls.push(["file", id]); if (options.storageFailure) throw Error("Synthetic file path"); return `private://cctv/${id}-${digest}.${mime === "video/mp4" ? "mp4" : "webm"}`; } };
      if (name.startsWith(".")) return load(resolve(dirname(absolute), name + ".ts"));
      if (["zod", "react", "react/jsx-runtime"].includes(name) || name.startsWith("node:")) return require(name);
      throw Error("Unexpected offline import");
    };
    const compiled = ts.transpileModule(readFileSync(absolute, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    vm.runInNewContext(compiled, { module: compiledModule, exports: compiledModule.exports, require: scopedRequire, Buffer, Blob, File, Response, Request, URL, Uint8Array, Date, process: { env: { NEXTAUTH_SECRET: "synthetic-test-secret-only", NEXTAUTH_URL: options.publicOrigin ?? origin } } }, { filename: absolute });
    return compiledModule.exports;
  }
  const ticket = (patch = {}) => ({ owner: account.idSatgasPPKS, laporanId: "demo-report", cctvId: "us06-demo-cam-a1", key, startedAt: Date.now() - 5000, expiresAt: Date.now() - 5000 + 24 * 3600000, ...patch });
  function token(patch = {}) { const t = ticket(patch); t.expiresAt = t.startedAt + 24 * 3600000; return load("capture-server.ts").signCapture(t); }
  const bytes = Buffer.from([0, 0, 0, 24, ...Buffer.from("ftypisomsynthetic-only")]);
  const begin = (patch = {}, requestOrigin = origin) => load("api/capture-begin.ts").POST(new Request(origin + "/begin", { method: "POST", headers: { Origin: requestOrigin, "Content-Type": "application/json" }, body: JSON.stringify({ laporanId: "demo-report", cctvId: "us06-demo-cam-a1", key, ...patch }) }));
  const save = (signedToken, patch = {}) => {
    const form = new FormData(); form.set("token", signedToken); form.set("durationMs", String(patch.duration ?? 2000)); form.set("video", new File([patch.bytes ?? bytes], "synthetic.mp4", { type: patch.mime ?? "video/mp4" }));
    return load("api/capture-save.ts").POST(new Request(origin + "/save", { method: "POST", headers: { Origin: origin }, body: form }));
  };
  return { load, calls, records, account, ticket, token, begin, save };
}

for (const [label, options, status] of [["anonymous", { anonymous: true }, 401], ["Pelapor", { role: "PELAPOR" }, 403], ["missing account", { missingAccount: true }, 403]]) {
  test(`capture begin/save reject ${label} without file/database writes`, async () => {
    const h = harness(options); assert.equal((await h.begin()).status, status); assert.equal((await h.save(h.token())).status, status); assert.equal(h.calls.length, 0);
  });
}
test("begin checks same origin, logical camera, account and structured case location", async () => {
  for (const [patch, requestOrigin, status] of [[{}, "https://evil.example", 403], [{ cctvId: "other-camera" }, origin, 400], [{ key: "not-uuid" }, origin, 400]]) assert.equal((await harness().begin(patch, requestOrigin)).status, status);
  for (const options of [{ wrongLocation: true }, { wrongCode: true }, { inactive: true }]) assert.equal((await harness(options).begin()).status, 403);
  const h = harness(), response = await h.begin(); assert.equal(response.status, 200);
  const body = await response.json(); const ticket = h.load("capture-server.ts").readCapture(body.data.token, h.account.idSatgasPPKS);
  assert.equal(ticket.cctvId, "us06-demo-cam-a1"); assert.equal(h.calls.length, 0);
});
test("tickets cannot be forged, moved to another account, or replayed after expiration", async () => {
  const h = harness(); assert.equal((await h.save(h.token() + "changed")).status, 400);
  assert.equal((await h.save(h.token({ owner: "someone-else" }))).status, 403);
  assert.equal((await h.save(h.token({ startedAt: Date.now() - 25 * 3600000 }))).status, 400);
  assert.equal(h.calls.length, 0);
});
test("canonical localhost URL accepts the actual loopback Host, but not a foreign Origin", () => {
  const { requireCaptureOrigin } = harness().load("capture-server.ts");
  assert.doesNotThrow(() => requireCaptureOrigin(new Request(origin + "/capture", { headers: { Host: "127.0.0.1:3000", Origin: "http://127.0.0.1:3000" } })));
  assert.throws(() => requireCaptureOrigin(new Request(origin + "/capture", { headers: { Host: "127.0.0.1:3000", Origin: "https://evil.example", "X-Forwarded-Host": "evil.example" } })));
});
test("trusted HTTPS public origin works behind a loopback proxy without trusting forwarded host", () => {
  const { requireCaptureOrigin } = harness({ publicOrigin: "https://demo.tailnet.example" }).load("capture-server.ts");
  assert.doesNotThrow(() => requireCaptureOrigin(new Request(origin + "/capture", { headers: { Host: "localhost:3000", Origin: "https://demo.tailnet.example" } })));
  assert.throws(() => requireCaptureOrigin(new Request(origin + "/capture", { headers: { Host: "localhost:3000", Origin: "https://different.example", "X-Forwarded-Host": "different.example" } })));
});
test("invalid MIME/content, duration and oversized body stop before writing", async () => {
  const h = harness(), token = h.token();
  for (const patch of [{ mime: "text/html" }, { bytes: Buffer.from("not-video") }, { duration: 0 }, { duration: 120000 }]) assert.equal((await h.save(token, patch)).status, 400);
  const request = new Request(origin + "/save", { method: "POST", headers: { Origin: origin, "Content-Length": String(30 * 1024 * 1024) }, body: "x" });
  assert.equal((await h.load("api/capture-save.ts").POST(request)).status, 413); assert.equal(h.calls.length, 0);
});
test("parallel retries produce one metadata INSERT and same persisted identity", async () => {
  const h = harness(), token = h.token(); const replies = await Promise.all([h.save(token), h.save(token)]);
  assert.ok(replies.every((r) => [200, 201].includes(r.status))); assert.equal(h.calls.filter(([c]) => c === "insert").length, 1);
  const [saved] = h.records.values(); assert.equal(saved.mimeType, "video/mp4"); assert.equal(saved.isSimulasi, false); assert.equal(saved.cctvId, "us06-demo-cam-a1");
  assert.equal((await h.save(token)).status, 200); assert.equal(h.calls.filter(([c]) => c === "insert").length, 1);
});
test("lost acknowledgement returns committed record; changed payload never overwrites it", async () => {
  const h = harness({ lostAck: true }), token = h.token(); assert.equal((await h.save(token)).status, 200);
  assert.equal((await h.save(token, { duration: 3000 })).status, 409); assert.equal(h.records.size, 1);
});
test("uncertain DB acknowledgement is 503 without leaking internals or deleting media", async () => {
  const h = harness({ unverifiable: true }); const r = await h.save(h.token()); assert.equal(r.status, 503); assert.ok(!(await r.text()).includes("Synthetic")); assert.equal(h.calls.filter(([c]) => c === "file").length, 1);
});
test("WebM is stored as WebM, not mislabeled as MP4; owner namespaces differ", async () => {
  const h = harness(); assert.equal((await h.save(h.token(), { bytes: Buffer.from([26, 69, 223, 163, 1, 2]), mime: "video/webm" })).status, 201);
  assert.equal([...h.records.values()][0].mimeType, "video/webm");
  const { captureIdentity } = h.load("capture-server.ts"); assert.notEqual(captureIdentity(h.ticket()), captureIdentity(h.ticket({ owner: "other-satgas" })));
});
test("private file publishing is immutable/idempotent, including concurrent retries", async () => {
  const dir = await mkdtemp(join(tmpdir(), "us07-capture-test-"));
  try {
    const { saveCapture } = harness({ realStorage: true, storageRoot: dir }).load("capture-storage.ts");
    const id = "capture-" + "a".repeat(22), digest = "b".repeat(64), bytes = Buffer.from("synthetic-media");
    const results = await Promise.all([saveCapture(bytes, id, digest, "video/webm"), saveCapture(bytes, id, digest, "video/webm")]);
    assert.equal(results[0], results[1]); assert.equal((await readdir(join(dir, "cctv"))).length, 1);
    await assert.rejects(() => saveCapture(Buffer.from("different"), id, digest, "video/webm"));
    assert.equal((await readdir(join(dir, "cctv"))).length, 1);
  } finally { assert.ok(resolve(dir).startsWith(resolve(tmpdir()) + sep + "us07-capture-test-")); await rm(dir, { recursive: true, force: true }); }
});

function fakeCamera(options = {}) {
  const h = harness(), { CameraController } = h.load("camera-controller.ts");
  const calls = [], snapshots = [], saves = [], streams = [], recorders = [];
  let now = 0, scheduled, failSave = !!options.failSave;
  function stream() {
    const track = { kind: "video", onended: null, stop() { this.stopped = true; } };
    const value = { active: true, getTracks: () => [track], getVideoTracks: () => [track], getAudioTracks: () => [] };
    streams.push(value); return value;
  }
  const control = new CameraController({ secure: options.secure ?? true,
    media: { getUserMedia: async (constraints) => { calls.push(constraints); if (options.permissionError) throw { name: "NotAllowedError" }; return options.pendingPermission ? options.pendingPermission : stream(); }, enumerateDevices: async () => [{ kind: "videoinput", deviceId: "device-from-browser", label: "Generic Webcam" }] },
    supports: (mime) => mime === "video/mp4", uuid: () => key, now: () => now,
    later: (callback) => { scheduled = callback; return () => { scheduled = null; }; },
    begin: async () => "server-ticket", change: (state) => snapshots.push(state),
    save: async (value) => { saves.push(value); if (failSave) throw Error("network failure"); return { idRekaman: "saved", waktuMulai: "2026-12-07T12:00:00.000Z", waktuAkhir: "2026-12-07T12:00:02.000Z", mimeType: value.blob.type }; },
    makeRecorder: () => {
      const recorder = { mimeType: options.actualMime ?? "video/mp4", state: "inactive", ondataavailable: null, onstop: null, onerror: null,
        start() { this.state = "recording"; }, stop() { this.state = "inactive"; this.ondataavailable?.({ data: new Blob(["synthetic"], { type: this.mimeType }) }); queueMicrotask(() => void this.onstop?.()); } };
      recorders.push(recorder); return recorder;
    },
  });
  return { control, calls, snapshots, streams, saves, recorders, stream, time: (n) => { now = n; }, savedOk: () => { failSave = false; }, timer: () => scheduled?.() };
}
const flush = () => new Promise((resolve) => setImmediate(resolve));
test("camera panel renders mobile inline/muted preview and explicit controls without browser access on SSR", () => {
  const Panel = harness().load("camera-demo-panel.tsx").default;
  const html = renderToStaticMarkup(React.createElement(Panel, { laporanId: "report", cctvId: "us06-demo-cam-a1", onRange: () => {} }));
  assert.match(html, /<video[^>]*muted=""[^>]*playsInline=""/);
  for (const label of ["Aktifkan kamera", "Matikan kamera", "Mulai rekam", "Selesai &amp; simpan", "Kamera belakang", "HTTPS"]) assert.ok(html.includes(label));
  assert.ok(!html.includes("src=\"http"));
});
test("camera requests video without audio and switches to browser-provided device IDs", async () => {
  const h = fakeCamera(); h.control.choose("environment"); assert.equal(h.calls.length, 0); await h.control.activate(); assert.equal(h.calls[0].audio, false); assert.equal(h.calls[0].video.facingMode.ideal, "environment");
  await h.control.activate("device:device-from-browser"); assert.equal(h.calls[1].video.deviceId.exact, "device-from-browser"); assert.equal(h.calls[1].audio, false); assert.equal(h.streams[0].getTracks()[0].stopped, true);
  h.control.dispose(); assert.equal(h.streams[1].getTracks()[0].stopped, true);
});
test("insecure contexts and denied permissions produce clear messages without recording", async () => {
  const insecure = fakeCamera({ secure: false }); await insecure.control.activate(); assert.equal(insecure.calls.length, 0); assert.match(insecure.control.snapshot.message, /HTTPS/);
  const denied = fakeCamera({ permissionError: true }); await denied.control.activate(); assert.match(denied.control.snapshot.message, /Izin kamera ditolak/); assert.equal(denied.recorders.length, 0);
});
test("late permission result after dispose releases tracks and cannot update a new activation", async () => {
  let resolvePermission; const permission = new Promise((resolve) => { resolvePermission = resolve; });
  const h = fakeCamera({ pendingPermission: permission }); const opening = h.control.activate(); const late = h.stream(); h.control.dispose(); const count = h.snapshots.length;
  resolvePermission(late); await opening; assert.equal(late.getTracks()[0].stopped, true); assert.equal(h.snapshots.length, count);
});
test("failed upload retries the exact same Blob/ticket/duration; no recapture or new request identity", async () => {
  const h = fakeCamera({ failSave: true }); await h.control.activate(); await h.control.start(); h.time(2000); h.control.finish(); await flush();
  assert.equal(h.control.snapshot.phase, "pending"); assert.equal(h.control.hasUnsaved, true);
  const original = h.saves[0]; await h.control.start(); assert.equal(h.recorders.length, 1);
  h.savedOk(); await h.control.retrySave(); assert.equal(h.saves[1], original); assert.equal(h.control.snapshot.phase, "saved"); assert.equal(h.control.hasUnsaved, false);
  h.control.turnOff(); assert.equal(h.streams[0].getTracks()[0].stopped, true);
});
test("turn off during capture finalizes upload and releases video; actual recorder MIME is retained", async () => {
  const h = fakeCamera({ actualMime: "video/webm;codecs=vp8" }); await h.control.activate(); await h.control.start(); h.time(3000); h.control.turnOff(); await flush();
  assert.equal(h.streams[0].getTracks()[0].stopped, true); assert.equal(h.control.snapshot.phase, "saved"); assert.equal(h.saves[0].blob.type, "video/webm"); assert.equal(h.control.snapshot.stream, null);
});
test("auto stop respects 60 seconds and disposal prevents late uploads/state changes", async () => {
  const h = fakeCamera(); await h.control.activate(); await h.control.start(); h.time(60000); h.timer(); await flush(); assert.equal(h.control.snapshot.phase, "saved"); assert.equal(h.saves[0].durationMs, 60000);
  const closed = fakeCamera(); await closed.control.activate(); await closed.control.start(); closed.time(2000); closed.control.dispose(); const count = closed.snapshots.length; await flush(); assert.equal(closed.saves.length, 0); assert.equal(closed.snapshots.length, count);
});
test("suggested WIB range handles midnight while preserving existing single-day search", () => {
  const { captureSearchRange } = harness().load("capture-policy.ts");
  const range = captureSearchRange({ waktuMulai: "2026-12-07T16:59:58.000Z", waktuAkhir: "2026-12-07T17:00:03.100Z" });
  assert.equal(range.tanggal, "2026-12-08"); assert.equal(range.mulai, "00:00:00"); assert.equal(range.akhir, "00:00:04");
});
