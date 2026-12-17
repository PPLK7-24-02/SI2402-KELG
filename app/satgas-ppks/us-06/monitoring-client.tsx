"use client";

import Link from "next/link";
import { useEffect, useReducer, useState, type FormEvent } from "react";
import type { z } from "zod";
import SatgasFrame from "../components/SatgasFrame";
import type { SatgasSidebarInfo } from "../components/SidebarSatgas";
import { CheckCircle, FileText, History, Search, Video } from "../components/icons";
import { cameraResultSchema, casePageSchema, type CaseOption } from "./contracts";
import { cameraReducer, initialCameraState } from "./camera-state";
import RecordingWorkspace from "../us-07/recording-workspace";
import LiveMonitoringWorkspace from "./live-monitoring-workspace";

const endpoint = "/api/satgas-ppks/monitoring-cctv/kasus";
const secondaryClass = "rounded-xl border border-[#dce7ed] bg-white px-4 py-2.5 text-sm font-semibold text-[#193652] hover:bg-slate-50 disabled:opacity-50";

async function readData<T>(url: string, schema: z.ZodType<T>, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, credentials: "same-origin", cache: "no-store", redirect: "error" });
  if (!response.ok) throw new Error("CCTV_REQUEST_FAILED");
  const body: unknown = await response.json();
  if (!body || typeof body !== "object" || !("success" in body) || body.success !== true || !("data" in body)) {
    throw new Error("CCTV_RESPONSE_INVALID");
  }
  return schema.parse(body.data);
}

function RecordingMode() {
  const [cases, setCases] = useState<CaseOption[]>([]);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [casesLoading, setCasesLoading] = useState(true);
  const [casesError, setCasesError] = useState(false);
  const [casesRetry, setCasesRetry] = useState(0);
  const [state, dispatch] = useReducer(cameraReducer, initialCameraState);
  const { caseId, generation } = state;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const parameters = new URLSearchParams({ q: query });
    if (cursor) parameters.set("cursor", cursor);
    readData(`${endpoint}?${parameters}`, casePageSchema, controller.signal)
      .then((page) => {
        if (!active) return;
        setCases((previous) => cursor ? [...previous, ...page.items] : page.items);
        setNextCursor(page.nextCursor);
        setCasesError(false);
      })
      .catch(() => { if (active) setCasesError(true); })
      .finally(() => { if (active) setCasesLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [query, cursor, casesRetry]);

  useEffect(() => {
    if (!caseId) return;
    const controller = new AbortController();
    readData(`${endpoint}/${encodeURIComponent(caseId)}/kamera`, cameraResultSchema, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) dispatch({ type: "loaded", caseId, generation, data });
      })
      .catch(() => {
        if (!controller.signal.aborted) dispatch({ type: "failed", caseId, generation });
      });
    return () => controller.abort();
  }, [caseId, generation]);

  function searchCases(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (casesLoading) return;
    const form = new FormData(event.currentTarget);
    setCasesLoading(true);
    setCursor(null);
    setQuery(String(form.get("q") ?? "").trim());
    setCasesRetry((previous) => previous + 1);
  }

  const selectedCamera = state.data?.cameras.find((camera) => camera.idCCTV === state.selectedId);
  const location = state.data?.lokasi;

  return (
      <RecordingWorkspace key={`${generation}:${state.selectedId ?? ""}`} context={selectedCamera && state.data && location ? {
        laporanId: state.caseId, nomorKasus: state.data.laporan.nomorKasus,
        cctvId: selectedCamera.idCCTV, kodeKamera: selectedCamera.kodeKamera, posisi: selectedCamera.posisi,
        namaGedung: location.namaGedung, area: location.area,
      } : null}>
      <section className="rounded-2xl border border-[#dce7ed] bg-white p-5 shadow-sm sm:p-6" aria-labelledby="choose-case" aria-busy={casesLoading}>
        <div className="mb-5 flex items-center gap-3">
          <span className="rounded-xl bg-teal-50 p-2.5 text-[#107b73]"><FileText className="h-5 w-5" /></span>
          <h2 id="choose-case" className="text-lg font-bold">Pilih kasus</h2>
        </div>
        <div className="grid gap-5">
          <form onSubmit={searchCases} className="flex items-end gap-2">
            <label className="min-w-0 flex-1 text-sm font-semibold">Cari nomor kasus
              <input name="q" maxLength={100} placeholder="Masukkan nomor kasus" className="mt-2 w-full rounded-xl border border-[#dce7ed] px-3 py-3 text-sm outline-none focus:border-[#107b73]" />
            </label>
            <button type="submit" disabled={casesLoading} className={`${secondaryClass} flex items-center gap-2`}><Search className="h-4 w-4" />Cari</button>
          </form>
          <label className="min-w-0 text-sm font-semibold">Nomor kasus
            <select aria-label="Nomor kasus" value={state.caseId} disabled={casesLoading && cases.length === 0}
              onChange={(event) => dispatch({ type: "case", id: event.target.value })}
              className="mt-2 block w-full rounded-xl border border-[#dce7ed] bg-white px-3 py-3 text-sm outline-none focus:border-[#107b73] disabled:bg-slate-50">
              <option value="">Pilih nomor kasus</option>
              {state.caseId && !cases.some((item) => item.idLaporan === state.caseId) && <option value={state.caseId}>{state.data?.laporan.nomorKasus ?? "Kasus terpilih"}</option>}
              {cases.map((item) => <option key={item.idLaporan} value={item.idLaporan}>{item.nomorKasus}</option>)}
            </select>
          </label>
        </div>
        {casesLoading && <p role="status" className="mt-4 text-sm text-slate-500">Memuat daftar kasus…</p>}
        {casesError && <div role="alert" className="mt-4 text-sm text-red-700">
          <p>Daftar kasus belum dapat dimuat. Periksa koneksi dan sesi Satgas Anda.</p>
          <button type="button" disabled={casesLoading} className={`${secondaryClass} mt-3`} onClick={() => { setCasesLoading(true); setCasesRetry((previous) => previous + 1); }}>Coba muat kasus lagi</button>
        </div>}
        {!casesLoading && !casesError && cases.length === 0 && <p className="mt-4 text-sm text-slate-500">Tidak ada kasus yang sesuai dengan pencarian.</p>}
        {nextCursor && !casesError && <button type="button" disabled={casesLoading} className={`${secondaryClass} mt-4`} onClick={() => { setCasesLoading(true); setCursor(nextCursor); }}>Muat kasus berikutnya</button>}
      </section>

      <div aria-live="polite" aria-busy={state.phase === "loading"}>
        {state.phase === "idle" && <section className="rounded-2xl border border-dashed border-[#cfdce6] bg-white p-10 text-center">
          <Video className="mx-auto h-9 w-9 text-[#107b73]" />
          <h2 className="mt-4 font-bold">Belum ada kasus yang dipilih</h2>
          <p className="mt-2 text-sm text-[#60748b]">Lokasi dan daftar kamera akan muncul setelah Anda memilih nomor kasus.</p>
        </section>}
        {state.phase === "loading" && <p role="status" className="rounded-2xl border border-[#dce7ed] bg-white p-8 text-sm text-[#60748b]">Memuat lokasi dan kamera kasus terpilih…</p>}
        {state.phase === "error" && <section role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <h2 className="font-bold text-red-800">Gagal memuat lokasi dan kamera</h2>
          <p className="mt-2 text-sm text-red-700">Periksa koneksi atau masuk kembali jika sesi sudah berakhir.</p>
          <div className="mt-4 flex flex-wrap items-center gap-4"><button type="button" className={secondaryClass} onClick={() => dispatch({ type: "retry" })}>Coba lagi</button><Link href="/login" className="text-sm font-semibold text-[#107b73] underline">Masuk kembali</Link></div>
        </section>}
        {state.phase === "ready" && state.data && <div className="space-y-5">
          <section className="rounded-2xl border border-[#dce7ed] bg-white p-5 shadow-sm sm:p-6" aria-label="Lokasi kasus">
            <p className="text-xs font-bold uppercase tracking-wide text-[#107b73]">{state.data.laporan.nomorKasus}</p>
            <h2 className="mt-2 text-lg font-bold">{location?.namaGedung ?? "Lokasi belum tersedia"}</h2>
            <p className="mt-1 text-sm text-[#60748b]">{location?.area}</p>
            <dl className="mt-4 border-t border-[#e5edf2] pt-4 text-sm"><dt className="font-semibold">Detail lokasi pada laporan</dt><dd className="mt-2 whitespace-pre-wrap break-words text-[#60748b]">{state.data.laporan.detailLokasi || "Tidak ada detail lokasi tambahan."}</dd></dl>
          </section>

          {state.data.mapping === "UNMAPPED" ? <section role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <h2 className="font-bold text-amber-900">Lokasi kasus belum dapat dipetakan</h2>
            <p className="mt-2 text-sm leading-relaxed text-amber-800">Laporan belum mempunyai referensi lokasi yang diketahui. Detail lokasi di atas dapat digunakan sebagai konteks pemeriksaan petugas.</p>
          </section> : <section aria-labelledby="camera-list">
            <div className="mb-4"><h2 id="camera-list" className="text-lg font-bold">Kamera pada lokasi kasus</h2><p className="mt-1 text-xs leading-relaxed text-[#60748b]">Menampilkan kamera aktif yang terdaftar pada gedung/area lokasi laporan. Detail lokasi bebas tidak menentukan cakupan pandang kamera.</p></div>
            {state.data.cameras.length === 0 ? <p role="status" className="rounded-2xl border border-[#dce7ed] bg-white p-8 text-sm text-[#60748b]">Belum ada kamera aktif yang dipetakan ke lokasi ini.</p> : <div className="grid gap-4">
              {state.data.cameras.map((camera) => {
                const chosen = state.selectedId === camera.idCCTV;
                return <article key={camera.idCCTV} data-camera-id={camera.idCCTV} className={`rounded-2xl border p-5 shadow-sm ${chosen ? "border-[#107b73] bg-teal-50 ring-1 ring-[#107b73]" : "border-[#dce7ed] bg-white"}`}>
                  <div className="flex items-center justify-between gap-3"><Video className="h-6 w-6 text-[#107b73]" />{camera.kodeKamera.startsWith("SIM-US06-") && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">Simulasi</span>}</div>
                  <h3 className="mt-4 break-words font-bold">{camera.kodeKamera}</h3>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm text-[#60748b]">{camera.posisi}</p>
                  <p className="mt-3 text-xs text-[#60748b]">{location?.namaGedung} · {location?.area}</p>
                  <button type="button" aria-pressed={chosen} aria-label={`Pilih ${camera.kodeKamera}`} onClick={() => dispatch({ type: "choose", id: camera.idCCTV })}
                    className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${chosen ? "bg-[#107b73] text-white" : "border border-[#dce7ed] text-[#107b73] hover:bg-teal-50"}`}>
                    {chosen && <CheckCircle className="h-4 w-4" />}{chosen ? "Terpilih" : "Pilih"}
                  </button>
                </article>;
              })}
            </div>}
          </section>}
          {selectedCamera && <section role="status" className="flex items-start gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-5" aria-label="Kamera terpilih">
            <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#107b73]" /><div><p className="font-bold text-[#107b73]">Kamera terpilih: {selectedCamera.kodeKamera}</p><p className="mt-1 text-sm text-[#60748b]">{selectedCamera.posisi}</p><p className="mt-2 text-xs text-[#60748b]">Pilihan berlaku untuk kasus ini selama halaman digunakan.</p></div>
          </section>}
        </div>}
      </div>
      </RecordingWorkspace>
  );
}


export default function MonitoringClient({ satgas }: { satgas: SatgasSidebarInfo }) {
  const [mode, setMode] = useState<"live" | "recording">("live");
  return (
    <SatgasFrame satgas={satgas} jejak={[{ label: "Monitoring CCTV" }]} judul="Monitoring CCTV">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Monitoring CCTV</h1>
          <p className="mt-2 text-sm text-[#60748b]">
            {mode === "live"
              ? "Pantau kondisi kamera dan lokasi kampus secara langsung."
              : "Cari dan periksa rekaman berdasarkan lokasi serta waktu kejadian kasus."}
          </p>
        </header>
        <nav aria-label="Mode monitoring CCTV" className="flex flex-wrap gap-2 rounded-2xl border border-[#dce7ed] bg-white p-2 shadow-sm">
          <button type="button" aria-pressed={mode === "live"} onClick={() => setMode("live")}
            className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition sm:flex-none ${mode === "live" ? "bg-[#107b73] text-white shadow-sm" : "text-[#60748b] hover:bg-slate-100"}`}>
            <Video className="h-5 w-5" /> Live Monitoring
          </button>
          <button type="button" aria-pressed={mode === "recording"} onClick={() => setMode("recording")}
            className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition sm:flex-none ${mode === "recording" ? "bg-[#107b73] text-white shadow-sm" : "text-[#60748b] hover:bg-slate-100"}`}>
            <History className="h-5 w-5" /> Riwayat Rekaman
          </button>
        </nav>
        {mode === "live" ? <LiveMonitoringWorkspace /> : <RecordingMode />}
      </div>
    </SatgasFrame>
  );
}
