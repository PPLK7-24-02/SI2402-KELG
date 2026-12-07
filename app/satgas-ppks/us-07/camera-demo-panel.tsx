"use client";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { CameraController, emptyCamera } from "./camera-controller";
import { captureSearchRange, savedCaptureSchema, type SavedCapture } from "./capture-policy";
import { formatWib, type Filters } from "./contracts";

const endpoint = "/api/satgas-ppks/monitoring-cctv/capture";
const button = "min-h-11 rounded-xl border border-[#cbdbe5] px-3 py-2 text-sm font-semibold text-[#193652] disabled:opacity-50";
const beginResult = z.object({ success: z.literal(true), data: z.object({ token: z.string().min(1) }) });

export default function CameraDemoPanel({ laporanId, cctvId, onRange }: { laporanId: string; cctvId: string; onRange: (range: Filters) => void }) {
  const [state, setState] = useState(emptyCamera);
  const control = useRef<CameraController | null>(null);
  const preview = useRef<HTMLVideoElement>(null);
  function controller() {
    if (!control.current) control.current = new CameraController({
      secure: window.isSecureContext, media: navigator.mediaDevices,
      supports: (mime) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mime),
      makeRecorder: (stream, mimeType) => new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_000_000 }),
      uuid: () => crypto.randomUUID(), now: () => performance.now(),
      later: (callback, ms) => { const timer = setTimeout(callback, ms); return () => clearTimeout(timer); },
      begin: async (key) => {
        const response = await fetch(`${endpoint}/begin`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", redirect: "error", signal: AbortSignal.timeout(30000), body: JSON.stringify({ laporanId, cctvId, key }) });
        if (!response.ok) throw new Error("Capture init failed");
        return beginResult.parse(await response.json()).data.token;
      },
      save: async ({ token, durationMs, blob }) => {
        const form = new FormData(); form.set("token", token); form.set("durationMs", String(durationMs));
        form.set("video", blob, blob.type === "video/mp4" ? "capture.mp4" : "capture.webm");
        const response = await fetch(`${endpoint}/save`, { method: "POST", credentials: "same-origin", redirect: "error", signal: AbortSignal.timeout(120000), body: form });
        if (!response.ok) throw new Error("Capture upload failed");
        const body = await response.json(); if (body.success !== true) throw new Error("Capture acknowledgement invalid");
        return savedCaptureSchema.parse(body.data);
      }, change: setState,
    });
    return control.current;
  }
  useEffect(() => {
    const leaving = (event: BeforeUnloadEvent) => { if (control.current?.hasUnsaved) { event.preventDefault(); event.returnValue = ""; } };
    const hide = () => { control.current?.dispose(); control.current = null; setState(emptyCamera); };
    window.addEventListener("beforeunload", leaving); window.addEventListener("pagehide", hide);
    return () => { window.removeEventListener("beforeunload", leaving); window.removeEventListener("pagehide", hide); control.current?.dispose(); control.current = null; };
  }, []);
  useEffect(() => {
    const node = preview.current;
    if (!node) return;
    node.srcObject = state.stream;
    if (state.stream) void node.play().catch(() => undefined);
    return () => { node.pause(); node.srcObject = null; };
  }, [state.stream]);
  const busy = ["starting", "recording", "stopping", "uploading", "pending"].includes(state.phase);
  const saved: SavedCapture | null = state.saved;
  const range = saved ? captureSearchRange(saved) : null;
  return <section className="space-y-4 rounded-2xl border border-teal-200 bg-white p-5 shadow-sm" aria-label="Demo kamera perangkat">
    <div><h2 className="text-lg font-bold">Demo kamera perangkat</h2><p className="mt-2 text-sm text-[#60748b]">Sumber fisik perangkat ini dipetakan ke SIM-US06-A-01 · Gedung A. Tanpa audio. Pratinjau live tidak disiarkan ke perangkat lain.</p></div>
    <video ref={preview} autoPlay muted playsInline aria-label="Pratinjau kamera live" className="aspect-video w-full rounded-xl bg-[#142633]" />
    <label className="block text-sm font-semibold">Sumber kamera<select aria-label="Sumber kamera perangkat" value={state.choice} disabled={busy || state.phase === "opening"} onChange={(e) => controller().choose(e.target.value)} className="mt-2 block min-h-11 w-full rounded-xl border border-[#cbdbe5] bg-white p-3">
      <option value="user">Kamera depan / bawaan</option><option value="environment">Kamera belakang (jika tersedia)</option>
      {state.devices.map((d) => <option key={d.deviceId} value={`device:${d.deviceId}`}>{d.label}</option>)}
    </select></label>
    <div className="grid grid-cols-2 gap-2">
      <button type="button" className={button} disabled={busy || !!state.stream || state.phase === "opening"} onClick={() => void controller().activate()}>Aktifkan kamera</button>
      <button type="button" className={button} disabled={!state.stream && state.phase !== "opening" && state.phase !== "starting"} onClick={() => control.current?.turnOff()}>Matikan kamera</button>
      <button type="button" className={`${button} border-teal-700 bg-[#107b73] text-white`} disabled={!state.stream || busy} onClick={() => void controller().start()}>Mulai rekam</button>
      <button type="button" className={button} disabled={state.phase !== "recording"} onClick={() => control.current?.finish()}>Selesai &amp; simpan</button>
    </div>
    <p role={state.phase === "pending" || state.phase === "error" ? "alert" : "status"} className="text-sm leading-relaxed text-[#60748b]">{state.message || "Klik Aktifkan kamera untuk meminta izin video. Maksimal 60 detik / 20 MiB per rekaman."}</p>
    {state.phase === "pending" && <button type="button" className={button} onClick={() => void control.current?.retrySave()}>Coba simpan lagi</button>}
    {saved && range && <div className="space-y-3 rounded-xl bg-teal-50 p-4 text-sm text-teal-900" role="status"><p className="font-bold">Rekaman tersimpan di server</p><p>{formatWib(saved.waktuMulai)} – {formatWib(saved.waktuAkhir)} WIB · {saved.mimeType}</p><p>Cari tanggal {range.tanggal}, jam {range.mulai}–{range.akhir} WIB dari laptop atau HP pada server yang sama.</p><button type="button" className={button} onClick={() => onRange(range)}>Gunakan rentang ini di pencarian</button></div>}
    <p className="text-xs leading-relaxed text-[#60748b]">HP harus membuka HTTPS yang dipercaya browser. Webcam HP yang muncul di daftar perangkat laptop dapat dipilih seperti webcam biasa. Jangan ganti kasus/kamera atau tutup halaman saat rekaman belum terkonfirmasi.</p>
  </section>;
}
