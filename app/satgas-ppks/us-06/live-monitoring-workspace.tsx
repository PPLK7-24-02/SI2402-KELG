"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Search, ShieldCheck, Video } from "../components/icons";
import LiveCameraPanel from "./live-camera-panel";
import { liveListSchema, type LiveCamera } from "./live-contracts";

const api = "/api/satgas-ppks/monitoring-cctv";
const card = "rounded-2xl border border-[#dce7ed] bg-white shadow-sm";
type Filter = "all" | "live" | "offline";
const labels = { LIVE: "LIVE", OFFLINE: "OFFLINE", NONAKTIF: "NONAKTIF" };

function CameraThumbnail({ camera, tick }: { camera: LiveCamera; tick: number }) {
  const url = `${api}/live?${new URLSearchParams({ cctvId: camera.idCCTV, t: String(tick) })}`;
  const [failedUrl, setFailedUrl] = useState("");
  const show = camera.status === "LIVE" && failedUrl !== url;
  return (
    <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-[#122532]">
      <Video className="h-9 w-9 text-slate-500" />
      {show && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={url} loading="lazy" onError={() => setFailedUrl(url)}
          alt={`Cuplikan ${camera.kodeKamera}`} className="absolute inset-0 h-full w-full object-cover" />
      )}
      <span className={`absolute left-3 top-3 rounded-md px-2 py-1 text-[10px] font-bold ${show ? "bg-emerald-600 text-white" : "bg-black/70 text-slate-200"}`}>
        {camera.status === "LIVE" && show ? "● LIVE" : labels[camera.status === "LIVE" ? "OFFLINE" : camera.status]}
      </span>
    </div>
  );
}

export default function LiveMonitoringWorkspace() {
  const [cameras, setCameras] = useState<LiveCamera[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [tick, setTick] = useState(0);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;

    async function refresh() {
      if (stopped) return;
      controller = new AbortController();
      const timeout = setTimeout(() => controller?.abort(), 5000);
      try {
        const response = await fetch(`${api}/kamera`, {
          signal: controller.signal,
          credentials: "same-origin",
          cache: "no-store",
          redirect: "error",
        });
        if (!response.ok) throw new Error(
          [401, 403].includes(response.status) ? "Sesi Satgas atau hak akses tidak tersedia." : "Daftar kamera gagal dimuat."
        );
        const data = liveListSchema.parse(await response.json()).data.cameras;
        if (stopped) return;
        setCameras(data);
        setTick(Date.now());
        setSelectedId(previous => data.some(c => c.idCCTV === previous && c.isAktif)
          ? previous : data.find(c => c.status === "LIVE")?.idCCTV ?? "");
        setError("");
      } catch (err) {
        if (!stopped) {
          setCameras([]);
          setError(err instanceof Error && err.message === "Sesi Satgas atau hak akses tidak tersedia."
            ? err.message : "Daftar kamera belum dapat dimuat. Periksa koneksi dan sesi.");
        }
      } finally {
        clearTimeout(timeout);
        if (!stopped) setLoading(false);
      }
      if (!stopped) timer = setTimeout(refresh, 5000);
    }
    void refresh();
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
    };
  }, [retry]);

  const selected = cameras.find(c => c.idCCTV === selectedId && c.isAktif);
  const liveCount = cameras.filter(c => c.status === "LIVE").length;
  const offlineCount = cameras.filter(c => c.status === "OFFLINE").length;
  const visible = cameras.filter(c =>
    (filter === "all" || (filter === "live" ? c.status === "LIVE" : c.status !== "LIVE")) &&
    [c.kodeKamera, c.posisi, c.namaGedung, c.area].some(value => value.toLowerCase().includes(query.trim().toLowerCase()))
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-sm text-[#60748b]">
        <ShieldCheck className="h-5 w-5 shrink-0 text-[#107b73]" />
        Pemantauan khusus petugas Satgas PPKS. Pilih kamera tanpa memilih nomor kasus.
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { title: "Total kamera", value: cameras.length, dot: "bg-slate-400" },
          { title: "Sedang live", value: liveCount, dot: "bg-emerald-500" },
          { title: "Offline", value: offlineCount, dot: "bg-amber-500" },
          { title: "Nonaktif", value: cameras.length - liveCount - offlineCount, dot: "bg-slate-300" },
        ].map(item => (
          <div key={item.title} className={`${card} flex items-center justify-between p-4 sm:p-5`}>
            <div><p className="text-xs font-medium text-[#60748b] sm:text-sm">{item.title}</p><p className="mt-2 text-2xl font-bold text-[#102a43]">{loading || error ? "—" : item.value}</p></div>
            <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} />
          </div>
        ))}
      </div>

      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,2.35fr)_minmax(280px,1fr)]">
        {selected ? <LiveCameraPanel key={selected.idCCTV} camera={selected} /> : (
          <section className={`${card} overflow-hidden`}>
            <div className="p-5"><h2 className="text-lg font-bold">Live CCTV</h2><p className="mt-1 text-sm text-[#60748b]">Pilih kamera dari daftar di bawah.</p></div>
            <div className="flex aspect-video flex-col items-center justify-center gap-3 bg-[#122532] p-6 text-center text-slate-300">
              <Video className="h-12 w-12 text-slate-400" />
              <p className="font-semibold">{loading ? "Memuat kamera..." : error ? "Daftar kamera tidak tersedia" : liveCount === 0 ? "Belum ada kamera yang mengirim live feed" : "Pilih kamera yang sedang live"}</p>
              <p className="text-sm text-slate-400">Jalankan sumber CCTV untuk menampilkan frame terbaru.</p>
            </div>
          </section>
        )}
        <aside className={`${card} p-5`}>
          <h2 className="font-bold">Informasi kamera</h2>
          {selected ? (
            <dl className="mt-5 space-y-4 text-sm">
              {[
                ["Kode kamera", selected.kodeKamera],
                ["Gedung", selected.namaGedung],
                ["Area", selected.area],
                ["Posisi", selected.posisi],
                ["Sumber", "Frame terbaru dari layanan kamera"],
              ].map(([label, value]) => (
                <div key={label}><dt className="text-[#60748b]">{label}</dt><dd className="mt-1 break-words font-semibold text-[#102a43]">{value}</dd></div>
              ))}
              <div className="border-t border-[#dce7ed] pt-4"><dt className="text-[#60748b]">Status sumber</dt><dd className="mt-1 font-semibold">{labels[selected.status]}</dd></div>
            </dl>
          ) : <p className="mt-3 text-sm text-[#60748b]">Belum ada kamera terpilih.</p>}
        </aside>
      </div>

      <section className={`${card} p-5 sm:p-6`} aria-label="Pilihan kamera">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Pilihan kamera CCTV</h2>
          <button type="button" onClick={() => { setLoading(true); setRetry(n => n + 1); }}
            className="inline-flex items-center gap-2 rounded-xl border border-[#dce7ed] px-3 py-2 text-sm font-semibold text-[#107b73] hover:bg-teal-50">
            <RefreshCw className="h-4 w-4" /> Segarkan
          </button>
        </header>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="flex flex-1 items-center gap-2 rounded-xl border border-[#dce7ed] px-3 py-2.5">
            <Search className="h-4 w-4 shrink-0 text-[#60748b]" />
            <input aria-label="Cari kamera atau lokasi" placeholder="Cari kamera atau lokasi" value={query} onChange={e => setQuery(e.target.value)}
              className="w-full min-w-36 bg-transparent text-sm outline-none" />
          </div>
          <div className="flex rounded-xl bg-[#f1f5f8] p-1">
            {([["all", "Semua"], ["live", "Live"], ["offline", "Offline / nonaktif"]] as const).map(([value, label]) =>
              <button type="button" key={value} onClick={() => setFilter(value)} aria-pressed={filter === value}
                className={`rounded-lg px-3 py-2 text-xs font-semibold ${filter === value ? "bg-white text-[#107b73] shadow-sm" : "text-[#60748b]"}`}>{label}</button>
            )}
          </div>
        </div>
        {error ? <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p> :
          loading ? <p role="status" className="mt-5 text-sm text-[#60748b]">Memuat daftar kamera…</p> :
          !visible.length ? <p className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-[#60748b]">Tidak ada kamera yang sesuai.</p> : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {visible.map(camera => {
                const chosen = selected?.idCCTV === camera.idCCTV;
                return <button key={camera.idCCTV} type="button" disabled={camera.status !== "LIVE"} aria-pressed={chosen}
                  onClick={() => setSelectedId(camera.idCCTV)}
                  className={`group overflow-hidden rounded-xl border text-left transition focus-visible:outline-2 focus-visible:outline-[#107b73] disabled:cursor-not-allowed ${chosen ? "border-[#107b73] ring-2 ring-[#107b73]" : "border-[#dce7ed] enabled:hover:border-[#107b73]"}`}>
                  <CameraThumbnail camera={camera} tick={tick} />
                  <div className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="break-words font-bold text-[#102a43]">{camera.kodeKamera}</span>
                      {chosen && <span className="rounded-full bg-teal-50 px-2 py-1 text-[11px] font-semibold text-[#107b73]">Terpilih</span>}
                    </div>
                    <p className="mt-1 text-sm text-[#60748b]">{camera.namaGedung} · {camera.posisi}</p>
                    <p className="mt-2 text-xs text-slate-500">{camera.status === "LIVE" ? "Klik untuk memantau" : camera.status === "NONAKTIF" ? "Kamera dinonaktifkan" : "Sumber belum terhubung"}</p>
                  </div>
                </button>;
              })}
            </div>
          )}
      </section>
    </div>
  );
}
