"use client";
import { useEffect, useReducer, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { FolderOpen, ShieldCheck, Video } from "../components/icons";
import { formatWib, resultsSchema, searchSchema, wibRange, type Recording } from "./contracts";
import { initialRecordingState, recordingReducer } from "./recording-state";
import CameraDemoPanel from "./camera-demo-panel";
import { CAPTURE_CAMERA_ID } from "./capture-policy";

export type RecordingContext = { laporanId: string; nomorKasus: string; cctvId: string; kodeKamera: string; posisi: string; namaGedung: string; area: string };
const api = "/api/satgas-ppks/monitoring-cctv/rekaman";
const card = "rounded-2xl border border-[#dce7ed] bg-white shadow-sm";

function wibDateTime(iso: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const date = `${value("year")}-${value("month")}-${value("day")}`;
  const time = `${value("hour")}:${value("minute")}:${value("second")}`;
  return { date, dateTime: `${date}T${time}` };
}

function RecordingPlayer({ item, laporanId }: { item: Recording; laporanId: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const source = `${api}/${encodeURIComponent(item.idRekaman)}/video?${new URLSearchParams({ laporanId })}`;
  useEffect(() => {
    const node = video.current;
    if (!node) return;
    // Development Strict Mode replays setup after cleanup on the same element.
    // Restore the source released by cleanup before starting media loading again.
    node.setAttribute("src", source);
    node.load();
    return () => { if (node) { node.pause(); node.removeAttribute("src"); node.load(); } };
  }, [source]);
  return <div>
    <video ref={video} controls playsInline preload="metadata" aria-label="Pemutar rekaman CCTV" className="aspect-video w-full bg-[#142633]"
      src={source}
      onError={() => setFailed(true)} onLoadedData={() => setFailed(false)} onTimeUpdate={() => setElapsed(video.current?.currentTime ?? 0)} />
    <p className="px-5 py-3 text-xs text-[#60748b]" aria-label="Waktu pemutaran">Posisi pemutaran: {Math.floor(elapsed)} detik · {formatWib(new Date(new Date(item.waktuMulai).getTime() + elapsed * 1000).toISOString())} WIB</p>
    {failed && <div role="alert" className="mx-5 mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">File video gagal dimuat. Periksa sesi atau ketersediaan file. <button type="button" className="font-bold underline" onClick={() => { setFailed(false); video.current?.load(); }}>Coba muat video lagi</button></div>}
  </div>;
}

export default function RecordingWorkspace({ context, children }: { context: RecordingContext | null; children: ReactNode }) {
  const router = useRouter();
  const [state, dispatch] = useReducer(recordingReducer, initialRecordingState);
  const request = useRef(0);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); }, []);
  const selected = state.items.find((item) => item.idRekaman === state.selectedId);
  function changeFilter(field: "tanggal" | "mulai" | "akhir", value: string) {
    pending.current?.abort(); request.current++;
    dispatch({ type: "filter", field, value });
  }
  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); pending.current?.abort(); const version = ++request.current;
    const input = searchSchema.safeParse({ ...state.filters, laporanId: context?.laporanId, cctvId: context?.cctvId });
    if (!input.success || !wibRange(state.filters)) { dispatch({ type: "invalid", request: version }); return; }
    dispatch({ type: "search", request: version });
    const controller = new AbortController(); pending.current = controller;
    try {
      const response = await fetch(`${api}?${new URLSearchParams(input.data)}`, { signal: controller.signal, credentials: "same-origin", cache: "no-store", redirect: "error" });
      if (!response.ok) throw new Error("Search failed");
      const body = await response.json();
      if (body.success !== true) throw new Error("Invalid response");
      const data = resultsSchema.parse(body.data);
      if (!controller.signal.aborted && request.current === version) dispatch({ type: "loaded", request: version, items: data.items });
    } catch { if (!controller.signal.aborted && request.current === version) dispatch({ type: "failed", request: version }); }
  }
  return <>
    <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-5 text-sm text-blue-900"><ShieldCheck className="h-6 w-6 shrink-0" /><div><p className="font-bold">Akses rekaman dibatasi untuk petugas berwenang</p><p className="mt-1">Pilih kamera sesuai lokasi kasus dan cari periode kejadian. Seluruh tanggal dan jam menggunakan WIB (UTC+07:00).</p></div></div>
    <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(320px,1fr)]">
      <div className="min-w-0 space-y-5">
        <section className={`${card} overflow-hidden`} aria-label="Rekaman CCTV">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5"><div><h2 className="text-lg font-bold">{context?.kodeKamera ?? "Pemutar rekaman CCTV"}</h2><p className="mt-1 text-sm text-[#60748b]">{context ? `${context.namaGedung} · ${context.posisi}` : "Pilih kasus dan kamera di panel kanan."}</p></div>{state.phase === "ready" && state.items.length > 0 && <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">Rekaman tersedia</span>}</div>
          {selected && context ? <RecordingPlayer key={`${state.request}:${selected.idRekaman}`} item={selected} laporanId={context.laporanId} /> : <div className="flex aspect-video flex-col items-center justify-center gap-4 bg-[#142633] p-6 text-center text-slate-300"><Video className="h-12 w-12" /><p>Pilih kamera, isi periode WIB, lalu klik Tampilkan Rekaman.</p><p className="text-xs text-slate-400">Pilih salah satu hasil pencarian untuk mulai memutar.</p></div>}
        </section>
        <section className={`${card} p-5`} aria-label="Informasi rekaman terpilih"><h2 className="font-bold">Informasi rekaman terpilih</h2>{selected && context ? <dl className="mt-4 grid gap-5 text-sm sm:grid-cols-2"><div><dt className="text-[#60748b]">Nomor kasus</dt><dd className="mt-1 font-semibold">{context.nomorKasus}</dd></div><div><dt className="text-[#60748b]">Kamera dan lokasi</dt><dd className="mt-1 font-semibold">{context.kodeKamera} · {context.namaGedung} · {context.area}</dd></div><div className="sm:col-span-2"><dt className="text-[#60748b]">Periode rekaman (WIB)</dt><dd className="mt-1 font-semibold">{formatWib(selected.waktuMulai)} – {formatWib(selected.waktuAkhir)}</dd></div>{selected.isSimulasi && <div className="sm:col-span-2 rounded-lg bg-amber-50 p-3 font-semibold text-amber-800">Rekaman simulasi · video sintetis, bukan CCTV kampus.</div>}</dl> : <p className="mt-3 text-sm text-[#60748b]">Belum ada rekaman yang dipilih.</p>}
          {selected && context && <div className="mt-5 border-t border-[#dce7ed] pt-4">
            <button
              type="button"
              onClick={() => {
                const mulai = wibDateTime(selected.waktuMulai);
                const akhir = wibDateTime(selected.waktuAkhir);
                const params = new URLSearchParams({
                  nomorKasus: context.nomorKasus,
                  cctvId: context.cctvId,
                  kodeKamera: context.kodeKamera,
                  lokasi: `${context.namaGedung} · ${context.area}`,
                  tanggalRekaman: mulai.date,
                  periodeMulai: mulai.dateTime,
                  periodeAkhir: akhir.dateTime,
                  fileUrl: `${api}/${encodeURIComponent(selected.idRekaman)}/video?${new URLSearchParams({ laporanId: context.laporanId })}`,
                  idRekaman: selected.idRekaman,
                });
                router.push(`/satgas-ppks/pengelolaan-bukti?${params}`);
              }}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#107b73] px-4 py-3 text-sm font-semibold text-white"
            >
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
              Tandai sebagai Bukti
            </button>
          </div>}
        </section>
        <section className={`${card} p-5`} aria-label="Hasil pencarian rekaman" aria-live="polite"><h2 className="font-bold">Hasil pencarian</h2>
          {state.phase === "idle" && <p className="mt-3 text-sm text-[#60748b]">Hasil akan muncul setelah pencarian untuk kamera terpilih.</p>}
          {state.phase === "loading" && <p role="status" className="mt-3 text-sm text-[#60748b]">Mencari rekaman…</p>}
          {state.phase === "invalid" && <p role="alert" className="mt-3 text-sm text-red-700">Isi tanggal dan jam yang valid. Waktu akhir harus lebih besar dari waktu mulai, dalam hari WIB yang sama.</p>}
          {state.phase === "error" && <p role="alert" className="mt-3 text-sm text-red-700">Pencarian gagal. Periksa koneksi/sesi, lalu coba lagi. Persempit rentang jika hasil terlalu banyak.</p>}
          {state.phase === "ready" && state.items.length === 0 && <p role="status" className="mt-3 text-sm text-[#60748b]">Rekaman tidak tersedia untuk kamera dan periode WIB tersebut.</p>}
          <ul className="mt-4 space-y-3">{state.items.map((item) => <li key={item.idRekaman} className="rounded-xl border border-[#dce7ed] p-4"><p className="text-sm font-semibold">{context?.kodeKamera} · {context?.namaGedung} · {context?.posisi}</p><p className="mt-2 text-xs text-[#60748b]">{formatWib(item.waktuMulai)} – {formatWib(item.waktuAkhir)} WIB</p>{item.isSimulasi && <p className="mt-2 text-xs font-semibold text-amber-700">Rekaman simulasi</p>}{item.sumber === "DEMO_CAMERA" && <p className="mt-2 text-xs font-semibold text-teal-700">Rekaman demo kamera perangkat</p>}<button type="button" aria-pressed={selected?.idRekaman === item.idRekaman} className="mt-3 rounded-lg bg-[#107b73] px-4 py-2 text-sm font-semibold text-white" onClick={() => dispatch({ type: "select", id: item.idRekaman })}>{selected?.idRekaman === item.idRekaman ? "Rekaman terpilih" : "Putar rekaman"}</button></li>)}</ul>
        </section>
      </div>
      <div className="order-first min-w-0 space-y-5 xl:order-last">{children}
        {context?.cctvId === CAPTURE_CAMERA_ID && <CameraDemoPanel laporanId={context.laporanId} cctvId={context.cctvId} onRange={(range) => {
          pending.current?.abort(); request.current += 3;
          dispatch({ type: "filter", field: "tanggal", value: range.tanggal });
          dispatch({ type: "filter", field: "mulai", value: range.mulai });
          dispatch({ type: "filter", field: "akhir", value: range.akhir });
        }} />}
        <form onSubmit={search} className={`${card} space-y-4 p-5`} aria-label="Pencarian rekaman WIB">
          <h2 className="text-lg font-bold">Periode rekaman</h2><p className="text-xs text-[#60748b]">{context ? `Kamera terpilih: ${context.kodeKamera}` : "Pilih kamera terlebih dahulu."}</p>
          <label className="block text-sm font-semibold">Tanggal rekaman (WIB)<input type="date" required aria-label="Tanggal rekaman WIB" value={state.filters.tanggal} onChange={(e) => changeFilter("tanggal", e.target.value)} className="mt-2 block w-full rounded-xl border border-[#dce7ed] p-3" /></label>
          <div className="grid grid-cols-2 gap-3">{(["mulai", "akhir"] as const).map((field) => <label key={field} className="block text-sm font-semibold">{field === "mulai" ? "Waktu mulai" : "Waktu akhir"} (WIB)<input type="time" step="1" required aria-label={`Waktu ${field} WIB`} value={state.filters[field]} onChange={(e) => changeFilter(field, e.target.value)} className="mt-2 block w-full rounded-xl border border-[#dce7ed] p-3" /></label>)}</div>
          <button type="submit" disabled={!context || state.phase === "loading"} className="w-full rounded-xl bg-[#107b73] px-4 py-3 text-sm font-bold text-white disabled:opacity-50">Tampilkan Rekaman</button>
        </form>
      </div>
    </div>
  </>;
}
