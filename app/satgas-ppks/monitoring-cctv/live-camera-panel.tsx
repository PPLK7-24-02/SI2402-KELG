"use client";

import { useEffect, useRef, useState } from "react";
import { Video } from "../components/icons";

type Props = {
  laporanId: string;
  cctvId: string;
  kodeKamera: string;
  namaGedung: string;
  posisi: string;
};

export default function LiveCameraPanel({
  laporanId,
  cctvId,
  kodeKamera,
  namaGedung,
  posisi,
}: Props) {
  const image = useRef<HTMLImageElement>(null);

  const [status, setStatus] = useState<
    "connecting" | "live" | "offline" | "denied"
  >("connecting");

  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController | undefined;
    let imageUrl: string | null = null;

    setStatus("connecting");

    async function refresh() {
      if (stopped) return;

      controller = new AbortController();

      const timeout = setTimeout(
        () => controller?.abort(),
        4000
      );

      function clearFrame() {
        image.current?.removeAttribute("src");

        if (imageUrl) {
          URL.revokeObjectURL(imageUrl);
          imageUrl = null;
        }
      }

      try {
        const query = new URLSearchParams({
          laporanId,
          cctvId,
        });

        const response = await fetch(
          `/api/satgas-ppks/monitoring-cctv/live?${query}`,
          {
            cache: "no-store",
            credentials: "same-origin",
            redirect: "error",
            signal: controller.signal,
          }
        );

        if (stopped) return;

        if ([401, 403, 404].includes(response.status)) {
          clearFrame();
          setStatus("denied");
          return;
        }

        if (!response.ok) {
          throw new Error("Kamera tidak tersedia");
        }

        const blob = await response.blob();

        if (blob.type !== "image/jpeg") {
          throw new Error("Format frame tidak valid");
        }

        if (stopped) return;

        const nextUrl = URL.createObjectURL(blob);
        const previousUrl = imageUrl;

        imageUrl = nextUrl;

        if (image.current) {
          image.current.src = nextUrl;
        }

        if (previousUrl) {
          URL.revokeObjectURL(previousUrl);
        }

        setStatus("live");

      } catch {
        if (!stopped) {
          clearFrame();
          setStatus("offline");
        }
      } finally {
        clearTimeout(timeout);
      }

      if (!stopped) {
        timer = setTimeout(refresh, 400);
      }
    }

    void refresh();

    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
      image.current?.removeAttribute("src");

      if (imageUrl) {
        URL.revokeObjectURL(imageUrl);
      }
    };

  }, [laporanId, cctvId, retry]);

  return (
    <section className="overflow-hidden rounded-2xl border border-[#dce7ed] bg-white shadow-sm">

      <div className="flex items-center justify-between gap-4 p-5">
        <div>
          <h2 className="text-lg font-bold">
            {kodeKamera}
          </h2>

          <p className="mt-1 text-sm text-[#60748b]">
            {namaGedung} · {posisi}
          </p>
        </div>

        <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${
          status === "live"
            ? "bg-emerald-100 text-emerald-700"
            : "bg-slate-100 text-slate-600"
        }`}>
          {status === "live"
            ? "● LIVE"
            : status === "connecting"
            ? "Menghubungkan..."
            : status === "denied"
            ? "Akses tidak tersedia"
            : "OFFLINE"}
        </span>
      </div>

      <div className="relative flex aspect-video items-center justify-center bg-[#122532]">

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={image}
          alt={`Live CCTV ${kodeKamera}`}
          className={`h-full w-full object-contain ${
            status === "live" ? "block" : "hidden"
          }`}
        />

        {status !== "live" && (
          <div className="p-6 text-center text-slate-300">

            <Video className="mx-auto mb-4 h-12 w-12" />

            <p className="font-semibold">
              {status === "connecting"
                ? "Menghubungkan ke kamera CCTV..."
                : status === "denied"
                ? "Kamera tidak dapat diakses"
                : "Kamera belum terhubung"}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              {status === "denied"
                ? "Periksa sesi dan pemilihan kasus."
                : "Pastikan sumber kamera sedang berjalan."}
            </p>

            <button
              type="button"
              onClick={() => setRetry((n) => n + 1)}
              className="mt-5 rounded-lg bg-[#107b73] px-4 py-2 text-sm font-semibold text-white"
            >
              Hubungkan kembali
            </button>

          </div>
        )}

      </div>

      <div className="flex items-center justify-between px-5 py-3 text-xs text-[#60748b]">
        <span>{kodeKamera} · Pemantauan langsung</span>

        <button
          type="button"
          disabled={status !== "live"}
          onClick={() => {
            const node = image.current;
            if (node?.requestFullscreen) {
              void node.requestFullscreen().catch(() => {});
            }
          }}
          className="font-semibold text-[#107b73] disabled:opacity-40"
        >
          Layar penuh
        </button>
      </div>

    </section>
  );
}