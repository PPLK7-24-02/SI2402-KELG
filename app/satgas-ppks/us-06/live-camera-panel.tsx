"use client";
import { useEffect, useRef, useState } from "react";
import { RefreshCw, Video } from "../components/icons";
import type { LiveCamera } from "./live-contracts";

const endpoint = "/api/satgas-ppks/monitoring-cctv/live";
type Status = "connecting" | "live" | "offline" | "denied";

export default function LiveCameraPanel({ camera }: { camera: LiveCamera }) {
  const image = useRef<HTMLImageElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>("connecting");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    let url: string | undefined;
    const node = image.current;

    function clearFrame() {
      node?.removeAttribute("src");
      if (url) URL.revokeObjectURL(url);
      url = undefined;
    }

    async function poll() {
      if (stopped) return;
      controller = new AbortController();
      const timeout = setTimeout(() => controller?.abort(), 4000);
      let delay = 400;
      try {
        const response = await fetch(`${endpoint}?${new URLSearchParams({ cctvId: camera.idCCTV })}`, {
          signal: controller.signal,
          cache: "no-store",
          credentials: "same-origin",
          redirect: "error",
        });
        if (stopped) return;
        if ([401, 403, 404].includes(response.status)) {
          clearFrame();
          setStatus("denied");
          return;
        }
        if (!response.ok || !response.headers.get("content-type")?.startsWith("image/jpeg")) {
          throw new Error("CAMERA_UNAVAILABLE");
        }
        const blob = await response.blob();
        if (stopped) return;
        const nextUrl = URL.createObjectURL(blob);
        const oldUrl = url;
        url = nextUrl;
        if (node) node.src = nextUrl;
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        setStatus("live");
      } catch {
        if (!stopped) {
          clearFrame();
          setStatus("offline");
          delay = 1500;
        }
      } finally { clearTimeout(timeout); }
      if (!stopped) timer = setTimeout(poll, delay);
    }

    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
      clearFrame();
    };
  }, [camera.idCCTV, retry]);

  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await container.current?.requestFullscreen();
    } catch { /* Fullscreen may not be supported by this browser. */ }
  }

  return (
    <section aria-label={`Live CCTV ${camera.kodeKamera}`} className="overflow-hidden rounded-2xl border border-[#dce7ed] bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="rounded-xl bg-teal-50 p-3 text-[#107b73]"><Video className="h-5 w-5" /></span>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold">{camera.kodeKamera}</h2>
            <p className="mt-1 text-sm text-[#60748b]">{camera.namaGedung} · {camera.posisi}</p>
          </div>
        </div>
        <span role="status" className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${status === "live" ? "bg-emerald-50 text-emerald-700" : status === "denied" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}>
          <span className={`h-2 w-2 rounded-full ${status === "live" ? "animate-pulse bg-emerald-500" : "bg-slate-400"}`} />
          {status === "live" ? "LIVE" : status === "connecting" ? "Menghubungkan" : status === "denied" ? "Akses ditolak" : "OFFLINE"}
        </span>
      </header>
      <div ref={container} className="relative flex aspect-video items-center justify-center overflow-hidden bg-[#122532]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={image} alt={`Live CCTV ${camera.kodeKamera}`} onError={() => setStatus("offline")}
          className={`absolute inset-0 h-full w-full object-contain ${status === "live" ? "block" : "hidden"}`} />
        {status !== "live" && (
          <div className="p-6 text-center text-slate-300">
            <Video className="mx-auto mb-4 h-12 w-12 text-slate-400" />
            <p className="font-semibold">{status === "connecting" ? "Menghubungkan ke CCTV..." : status === "denied" ? "Kamera tidak dapat diakses" : "Kamera belum mengirim frame"}</p>
            <p className="mt-2 text-sm text-slate-400">{status === "denied" ? "Periksa sesi Satgas atau status kamera." : "Pastikan program kamera sedang berjalan."}</p>
            {status !== "connecting" && <button type="button" onClick={() => { setStatus("connecting"); setRetry(n => n + 1); }}
              className="mt-5 rounded-xl bg-[#107b73] px-4 py-2.5 text-sm font-semibold text-white">Hubungkan kembali</button>}
          </div>
        )}
        {status === "live" && (
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-black/80 to-transparent p-4 pt-10 text-white">
            <span className="rounded-md bg-black/40 px-2 py-1 text-xs font-semibold"><span className="mr-1 text-red-400">●</span> LIVE · {camera.kodeKamera}</span>
            <button type="button" onClick={fullscreen} aria-label="Layar penuh"
              className="rounded-lg bg-black/55 p-2.5 hover:bg-black/80">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5" /></svg>
            </button>
          </div>
        )}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dce7ed] px-5 py-3">
        <p className="text-xs text-[#60748b]">{camera.area} · {status === "live" ? "Frame CCTV sedang diterima" : "Menunggu sumber kamera"}</p>
        <button type="button" onClick={() => { setStatus("connecting"); setRetry(n => n + 1); }} className="inline-flex items-center gap-2 text-xs font-semibold text-[#107b73]"><RefreshCw className="h-4 w-4" /> Hubungkan ulang</button>
      </footer>
    </section>
  );
}
