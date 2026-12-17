
"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import { Video } from "../components/icons";

type Props = {
  laporanId: string;
  cctvId: string;
  kodeKamera: string;
  namaGedung: string;
  posisi: string;
};

type CameraStatus =
  | "connecting"
  | "live"
  | "offline"
  | "denied";

export default function LiveCameraPanel({
  laporanId,
  cctvId,
  kodeKamera,
  namaGedung,
  posisi,
}: Props) {
  const image = useRef<HTMLImageElement>(null);
  const container = useRef<HTMLDivElement>(null);

  const [status, setStatus] =
    useState<CameraStatus>("connecting");

  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let stopped = false;

    let timer: ReturnType<typeof setTimeout>;

    let timeout: ReturnType<typeof setTimeout>;

    let controller: AbortController | null = null;

    let currentUrl: string | null = null;

    const endpoint =
      "/api/satgas-ppks/monitoring-cctv/live";

    setStatus("connecting");

    async function refresh() {
      if (stopped) return;

      controller = new AbortController();

      timeout = setTimeout(() => {
        controller?.abort();
      }, 5000);

      try {
        const params = new URLSearchParams({
          laporanId,
          cctvId,
        });

        const response = await fetch(
          `${endpoint}?${params}`,
          {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
            redirect: "error",
            signal: controller.signal,
          }
        );

        if (stopped) return;

        if (
          response.status === 401 ||
          response.status === 403
        ) {
          setStatus("denied");
          return;
        }

        if (!response.ok) {
          throw new Error("Camera unavailable");
        }

        const contentType =
          response.headers.get("Content-Type") ?? "";

        if (!contentType.startsWith("image/jpeg")) {
          throw new Error("Invalid camera frame");
        }

        const blob = await response.blob();

        if (stopped) return;

        const nextUrl = URL.createObjectURL(blob);

        const previousUrl = currentUrl;

        currentUrl = nextUrl;

        if (image.current) {
          image.current.src = nextUrl;
        }

        if (previousUrl) {
          URL.revokeObjectURL(previousUrl);
        }

        setStatus("live");

      } catch {
        if (!stopped) {
          if (image.current) {
            image.current.removeAttribute("src");
          }

          if (currentUrl) {
            URL.revokeObjectURL(currentUrl);
            currentUrl = null;
          }

          setStatus("offline");
        }
      } finally {
        clearTimeout(timeout);
      }

      if (!stopped) {
        timer = setTimeout(
          refresh,
          status === "denied" ? 2000 : 400
        );
      }
    }

    void refresh();

    return () => {
      stopped = true;

      clearTimeout(timer);
      clearTimeout(timeout);

      controller?.abort();

      if (image.current) {
        image.current.removeAttribute("src");
      }

      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };

  }, [laporanId, cctvId, retry]);

  /* =====================================================
     RECONNECT
  ===================================================== */

  function reconnect() {
    setStatus("connecting");
    setRetry((value) => value + 1);
  }

  /* =====================================================
     FULLSCREEN
  ===================================================== */

  async function fullscreen() {
    try {
      if (!document.fullscreenElement) {
        await container.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Browser menolak permintaan fullscreen.
    }
  }

  /* =====================================================
     RENDER
  ===================================================== */

  return (
    <section
      className="overflow-hidden rounded-2xl border border-[#dce7ed] bg-white shadow-sm"
    >

      {/* CAMERA HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-3 p-5">

        <div>
          <div className="flex items-center gap-2">

            <Video className="h-5 w-5 text-[#107b73]" />

            <h2 className="text-lg font-bold text-[#102a43]">
              {kodeKamera}
            </h2>

          </div>

          <p className="mt-1 text-sm text-[#60748b]">
            {namaGedung} · {posisi}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${
            status === "live"
              ? "bg-emerald-50 text-emerald-700"
              : status === "connecting"
              ? "bg-blue-50 text-blue-700"
              : status === "denied"
              ? "bg-red-50 text-red-700"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              status === "live"
                ? "animate-pulse bg-emerald-500"
                : status === "connecting"
                ? "bg-blue-500"
                : status === "denied"
                ? "bg-red-500"
                : "bg-slate-400"
            }`}
          />

          {status === "live"
            ? "LIVE"
            : status === "connecting"
            ? "Menghubungkan"
            : status === "denied"
            ? "Akses ditolak"
            : "OFFLINE"}
        </span>

      </div>

      {/* LIVE VIDEO VIEW */}

      <div
        ref={container}
        className="relative flex aspect-video items-center justify-center overflow-hidden bg-[#122532]"
      >

        {/* LIVE FRAME */}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={image}
          alt={`Live CCTV ${kodeKamera}`}
          className={`h-full w-full object-contain ${
            status === "live" ? "block" : "hidden"
          }`}
        />

        {/* EMPTY / ERROR STATE */}

        {status !== "live" && (
          <div className="flex flex-col items-center justify-center p-6 text-center text-slate-300">

            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5">
              <Video className="h-9 w-9" />
            </div>

            <h3 className="font-semibold">
              {status === "connecting"
                ? "Menghubungkan ke CCTV..."
                : status === "denied"
                ? "Akses kamera tidak tersedia"
                : "Kamera sedang offline"}
            </h3>

            <p className="mt-2 max-w-sm text-sm text-slate-400">
              {status === "connecting"
                ? "Sedang mengambil frame terbaru dari kamera."
                : status === "denied"
                ? "Sesi petugas atau hak akses kamera perlu diperiksa."
                : "Pastikan kamera dan layanan sumber live sedang berjalan."}
            </p>

            <button
              type="button"
              onClick={reconnect}
              disabled={status === "connecting"}
              className="mt-5 rounded-xl bg-[#107b73] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#09665f] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {status === "connecting"
                ? "Menghubungkan..."
                : "Hubungkan kembali"}
            </button>

          </div>
        )}

        {/* FULLSCREEN BUTTON */}

        {status === "live" && (
          <button
            type="button"
            onClick={fullscreen}
            aria-label="Tampilkan layar penuh"
            title="Layar penuh"
            className="absolute bottom-4 right-4 rounded-lg bg-black/60 p-2.5 text-white transition hover:bg-black/80"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M8 3H5a2 2 0 0 0-2 2v3" />
              <path d="M16 3h3a2 2 0 0 1 2 2v3" />
              <path d="M3 16v3a2 2 0 0 0 2 2h3" />
              <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
            </svg>
          </button>
        )}

      </div>

      {/* CAMERA FOOTER */}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#dce7ed] px-5 py-4">

        <div>
          <p className="text-sm font-semibold text-[#102a43]">
            {kodeKamera}
          </p>

          <p className="mt-1 text-xs text-[#60748b]">
            {namaGedung} · {posisi}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#60748b]">
          <span
            className={`h-2 w-2 rounded-full ${
              status === "live"
                ? "bg-emerald-500"
                : "bg-slate-400"
            }`}
          />

          {status === "live"
            ? "Pemantauan langsung aktif"
            : status === "connecting"
            ? "Menghubungkan ke sumber kamera"
            : "Tidak menerima frame kamera"}
        </div>

      </div>

    </section>
  );
}
