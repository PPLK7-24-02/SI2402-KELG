
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { useAiPolling } from "./useAiPolling";

import type { AlertSummary } from "@/lib/ai/dto";

import type {
  DashboardMonitoringData,
} from "@/app/api/satgas-ppks/dashboard/route";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle,
  Clock,
  FileText,
  History,
  RefreshCw,
  Search,
  ShieldCheck,
  Video,
  Siren,
  XCircle,
} from "./icons";

import SatgasFrame from "./SatgasFrame";

/* =====================================================
   TYPES
===================================================== */

type SatgasInfo = {
  name: string;
  email: string;
  initials: string;
};

type JenisPeriode =
  | "bulanan"
  | "semester"
  | "tahunan"
  | "rentang";

type TabDistribusi =
  | "status"
  | "kategori"
  | "lokasi";

type AiDashboardData = {
  periode: {
    dari: string;
    sampai: string;
  };

  ringkasan: {
    total: number;
    pending: number;
    terverifikasi: number;
    ditolak: number;
  };

  alerts: AlertSummary[];

  diperbaruiPada: string;
};

/* =====================================================
   CONFIGURATION
===================================================== */

const CARD =
  "rounded-2xl border border-[#e5edf2] bg-white p-5";

const INPUT =
  "rounded-xl border border-[#dce7ed] bg-white px-3 py-2 text-sm text-[#193652] outline-none focus:border-[#107b73]";

const LINK_BUTTON =
  "inline-flex items-center gap-2 rounded-xl border border-[#dce7ed] px-3 py-2 text-xs font-semibold text-[#193652] hover:border-[#107b73] hover:text-[#107b73]";

const PILIHAN_PERIODE: {
  value: JenisPeriode;
  label: string;
}[] = [
  { value: "bulanan", label: "Bulanan" },
  { value: "semester", label: "Semesteran" },
  { value: "tahunan", label: "Tahunan" },
  { value: "rentang", label: "Rentang Tanggal" },
];

const STATUS_ALERT: Record<
  string,
  { label: string; kelas: string }
> = {
  PENDING: {
    label: "Menunggu verifikasi",
    kelas:
      "bg-amber-50 text-amber-700 border-amber-200",
  },

  TERVERIFIKASI: {
    label: "Indikasi terverifikasi",
    kelas:
      "bg-emerald-50 text-emerald-700 border-emerald-200",
  },

  DITOLAK: {
    label: "Indikasi ditolak",
    kelas:
      "bg-red-50 text-red-700 border-red-200",
  },
};

const STATUS_LAPORAN: Record<string, string> = {
  DITERIMA: "Diterima",
  DIVERIFIKASI: "Diverifikasi",
  DITANGANI: "Ditangani",
  SELESAI: "Selesai",
  TIDAK_VALID: "Tidak valid",
};

const WARNA = [
  "#107b73",
  "#2563eb",
  "#f59e0b",
  "#7c3aed",
  "#ef4444",
  "#94a3b8",
];

/* =====================================================
   DATE UTILITIES
===================================================== */

function hariIniWib() {
  return new Date(
    Date.now() + 7 * 60 * 60 * 1000
  ).toISOString().slice(0, 10);
}

function formatTanggal(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

function formatTanggalIso(iso: string) {
  return formatTanggal(
    `${iso}T00:00:00+07:00`
  );
}

function formatWaktu(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso)) + " WIB";
}

function tanggalUTC(
  tahun: number,
  bulan: number,
  hari: number
) {
  return new Date(
    Date.UTC(tahun, bulan, hari)
  ).toISOString().slice(0, 10);
}

function daftarSemester(today: string) {
  const tahun = Number(today.slice(0, 4));
  const bulan = Number(today.slice(5, 7));

  let tahunAwal =
    bulan >= 8 ? tahun : tahun - 1;

  let jenis: "ganjil" | "genap" =
    bulan >= 8 || bulan === 1
      ? "ganjil"
      : "genap";

  return Array.from({ length: 6 }, () => {
    const result = {
      value: `${tahunAwal}-${jenis}`,
      label: `${
        jenis === "ganjil" ? "Ganjil" : "Genap"
      } ${tahunAwal}/${tahunAwal + 1}`,
    };

    if (jenis === "genap") {
      jenis = "ganjil";
    } else {
      jenis = "genap";
      tahunAwal--;
    }

    return result;
  });
}

/* =====================================================
   UI COMPONENTS
===================================================== */

function EmptyState({
  text,
}: {
  text: string;
}) {
  return (
    <div className="rounded-xl bg-[#f5f8fb] px-4 py-7 text-center text-sm text-[#71839c]">
      {text}
    </div>
  );
}

function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
    >
      <span>{message}</span>

      <button
        type="button"
        onClick={retry}
        className="shrink-0 font-semibold underline"
      >
        Coba lagi
      </button>
    </div>
  );
}

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  color,
}: {
  label: string;
  value: number | string;
  description: string;
  icon: typeof Video;
  color: string;
}) {
  return (
    <div className={CARD}>
      <div className="flex items-start gap-3">

        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color}`}
        >
          <Icon className="h-5 w-5" />
        </div>

        <div className="min-w-0">
          <p className="text-sm text-[#52677f]">
            {label}
          </p>

          <p className="mt-1 text-3xl font-black text-[#193652]">
            {value}
          </p>

          <p className="mt-2 text-xs text-[#71839c]">
            {description}
          </p>
        </div>

      </div>
    </div>
  );
}

/* =====================================================
   REPORT TREND CHART
===================================================== */

function GrafikTren({
  tren,
}: {
  tren: DashboardMonitoringData["tren"];
}) {
  const total = tren.data.reduce(
    (sum, item) => sum + item.jumlah,
    0
  );

  if (!tren.data.length || total === 0) {
    return (
      <EmptyState text="Belum ada laporan pada periode ini." />
    );
  }

  const width = 640;
  const height = 220;
  const left = 36;
  const right = 16;
  const top = 16;
  const bottom = 30;

  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;

  const maximum =
    Math.ceil(
      Math.max(
        4,
        ...tren.data.map((item) => item.jumlah)
      ) / 4
    ) * 4;

  const points = tren.data.map((item, index) => ({
    ...item,

    x:
      left +
      (tren.data.length === 1
        ? chartWidth / 2
        : (index / (tren.data.length - 1)) *
          chartWidth),

    y:
      top +
      chartHeight -
      (item.jumlah / maximum) * chartHeight,
  }));

  const line = points
    .map((point, index) =>
      `${index === 0 ? "M" : "L"}${point.x},${point.y}`
    )
    .join(" ");

  const base = top + chartHeight;

  const area =
    `${line} L${points[points.length - 1].x},${base}` +
    ` L${points[0].x},${base} Z`;

  const labelStep = Math.max(
    1,
    Math.ceil(points.length / 8)
  );

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label="Grafik tren laporan formal"
    >
      {[0, 1, 2, 3, 4].map((index) => {
        const y =
          top + (chartHeight / 4) * index;

        return (
          <g key={index}>
            <line
              x1={left}
              x2={width - right}
              y1={y}
              y2={y}
              stroke="#eef3f7"
            />

            <text
              x={left - 8}
              y={y + 4}
              fontSize="11"
              textAnchor="end"
              fill="#94a3b8"
            >
              {(maximum / 4) * (4 - index)}
            </text>
          </g>
        );
      })}

      <path
        d={area}
        fill="#107b73"
        fillOpacity="0.08"
      />

      <path
        d={line}
        fill="none"
        stroke="#107b73"
        strokeWidth="2.5"
      />

      {points.map((point, index) => (
        <g key={`${point.label}-${index}`}>
          <circle
            cx={point.x}
            cy={point.y}
            r="3.5"
            stroke="#107b73"
            strokeWidth="2"
            fill="white"
          >
            <title>
              {point.label}: {point.jumlah} laporan
            </title>
          </circle>

          {index % labelStep === 0 && (
            <text
              x={point.x}
              y={height - 8}
              fontSize="10"
              textAnchor="middle"
              fill="#71839c"
            >
              {point.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

/* =====================================================
   REPORT DISTRIBUTION
===================================================== */

function DistribusiDonat({
  distribusi,
}: {
  distribusi: DashboardMonitoringData["distribusi"];
}) {
  const [tab, setTab] =
    useState<TabDistribusi>("status");

  const source = distribusi[tab].filter(
    (item) => item.jumlah > 0
  );

  const total = source.reduce(
    (sum, item) => sum + item.jumlah,
    0
  );

  const items =
    source.length > 5
      ? [
          ...source.slice(0, 4),
          {
            nama: "Lainnya",
            jumlah: source
              .slice(4)
              .reduce(
                (sum, item) =>
                  sum + item.jumlah,
                0
              ),
          },
        ]
      : source;

  let position = 0;

  const gradient = total
    ? items.map((item, index) => {
        const start = position;

        position +=
          (item.jumlah / total) * 100;

        return `${WARNA[index % WARNA.length]} ${start}% ${position}%`;
      }).join(", ")
    : "";

  return (
    <div>
      <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-[#f0f4f8] p-1">

        {(
          ["status", "kategori", "lokasi"] as const
        ).map((value) => (
          <button
            type="button"
            key={value}
            onClick={() => setTab(value)}
            aria-pressed={tab === value}
            className={`rounded-lg py-2 text-xs font-semibold capitalize ${
              tab === value
                ? "bg-white text-[#107b73] shadow-sm"
                : "text-[#71839c]"
            }`}
          >
            {value}
          </button>
        ))}

      </div>

      {!total ? (
        <EmptyState text="Belum ada laporan pada periode ini." />
      ) : (
        <div className="space-y-5">

          <div
            className="relative mx-auto flex h-40 w-40 items-center justify-center rounded-full"
            style={{
              background: `conic-gradient(${gradient})`,
            }}
          >
            <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white">
              <span className="text-2xl font-black">
                {total}
              </span>
              <span className="text-xs text-[#71839c]">
                Laporan
              </span>
            </div>
          </div>

          {items.map((item, index) => (
            <div
              key={item.nama}
              className="flex items-center gap-2 text-sm"
            >
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{
                  backgroundColor:
                    WARNA[index % WARNA.length],
                }}
              />

              <span className="flex-1 text-[#52677f]">
                {item.nama}
              </span>

              <strong>{item.jumlah}</strong>

              <span className="w-10 text-right text-xs text-[#71839c]">
                {Math.round(
                  (item.jumlah / total) * 100
                )}%
              </span>
            </div>
          ))}

        </div>
      )}
    </div>
  );
}

/* =====================================================
   MAIN DASHBOARD
===================================================== */

export default function DashboardMonitoring({
  satgas,
}: {
  satgas: SatgasInfo;
}) {
  const today = useMemo(
    () => hariIniWib(),
    []
  );

  const currentYear = Number(
    today.slice(0, 4)
  );

  const semesters = useMemo(
    () => daftarSemester(today),
    [today]
  );

  const [jenisPeriode, setJenisPeriode] =
    useState<JenisPeriode>("bulanan");

  const [bulan, setBulan] =
    useState(today.slice(0, 7));

  const [semester, setSemester] =
    useState(semesters[0].value);

  const [tahun, setTahun] =
    useState(String(currentYear));

  const [rentangDari, setRentangDari] =
    useState(`${today.slice(0, 7)}-01`);

  const [rentangSampai, setRentangSampai] =
    useState(today);

  /* ===================================================
     PERIOD FILTER
  =================================================== */

  const periode = useMemo(() => {
    if (jenisPeriode === "bulanan") {
      const [year, month] =
        bulan.split("-").map(Number);

      if (
        !year ||
        !month ||
        month < 1 ||
        month > 12
      ) {
        return null;
      }

      return {
        dari: tanggalUTC(year, month - 1, 1),
        sampai: tanggalUTC(year, month, 0),
      };
    }

    if (jenisPeriode === "semester") {
      const [yearText, jenis] =
        semester.split("-");

      const year = Number(yearText);

      if (!year) return null;

      return jenis === "ganjil"
        ? {
            dari: `${year}-08-01`,
            sampai: `${year + 1}-01-31`,
          }
        : {
            dari: `${year + 1}-02-01`,
            sampai: `${year + 1}-07-31`,
          };
    }

    if (jenisPeriode === "tahunan") {
      return {
        dari: `${tahun}-01-01`,
        sampai: `${tahun}-12-31`,
      };
    }

    if (
      !rentangDari ||
      !rentangSampai ||
      rentangDari > rentangSampai
    ) {
      return null;
    }

    return {
      dari: rentangDari,
      sampai: rentangSampai,
    };

  }, [
    jenisPeriode,
    bulan,
    semester,
    tahun,
    rentangDari,
    rentangSampai,
  ]);

  const query = periode
    ? new URLSearchParams(periode).toString()
    : null;

  /* ===================================================
     SYNCHRONIZED DATA FETCHING
  =================================================== */

  const laporanFeed =
    useAiPolling<DashboardMonitoringData>(
      query
        ? `/api/satgas-ppks/dashboard?${query}`
        : null,
      10000
    );

  const aiFeed =
    useAiPolling<AiDashboardData>(
      query
        ? `/api/satgas-ppks/dashboard/ai?${query}`
        : null,
      10000
    );

  const laporan = laporanFeed.data;
  const ai = aiFeed.data;

  const aiSummary = ai?.ringkasan;
  const reportSummary = laporan?.ringkasan;

  const latestAlerts = ai?.alerts ?? [];

  function refreshAll() {
    laporanFeed.refresh();
    aiFeed.refresh();
  }

  const namaDepan = satgas.name.split(" ")[0];

  return (
    <SatgasFrame
      satgas={satgas}
      jejak={[{ label: "Dashboard" }]}
      judul="Dashboard Monitoring PPKS"
    >
      <div className="mx-auto max-w-[1600px] space-y-6">

        {/* HEADER */}

        <header className="flex flex-wrap items-end justify-between gap-4">

          <div>
            <h1 className="text-2xl font-black text-[#193652]">
              Selamat datang, {namaDepan}
            </h1>

            <p className="mt-1 text-sm text-[#71839c]">
              Pantau indikasi AI, laporan dan perkembangan
              penanganan kasus.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">

            <select
              value={jenisPeriode}
              onChange={(event) =>
                setJenisPeriode(
                  event.target.value as JenisPeriode
                )
              }
              className={INPUT}
              aria-label="Jenis periode"
            >
              {PILIHAN_PERIODE.map((item) => (
                <option
                  key={item.value}
                  value={item.value}
                >
                  {item.label}
                </option>
              ))}
            </select>

            {jenisPeriode === "bulanan" && (
              <input
                type="month"
                value={bulan}
                onChange={(event) =>
                  setBulan(event.target.value)
                }
                className={INPUT}
                aria-label="Pilih bulan"
              />
            )}

            {jenisPeriode === "semester" && (
              <select
                value={semester}
                onChange={(event) =>
                  setSemester(event.target.value)
                }
                className={INPUT}
                aria-label="Pilih semester"
              >
                {semesters.map((item) => (
                  <option
                    key={item.value}
                    value={item.value}
                  >
                    {item.label}
                  </option>
                ))}
              </select>
            )}

            {jenisPeriode === "tahunan" && (
              <select
                value={tahun}
                onChange={(event) =>
                  setTahun(event.target.value)
                }
                className={INPUT}
                aria-label="Pilih tahun"
              >
                {Array.from(
                  { length: 5 },
                  (_, index) =>
                    currentYear - index
                ).map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            )}

            {jenisPeriode === "rentang" && (
              <>
                <input
                  type="date"
                  value={rentangDari}
                  max={rentangSampai}
                  onChange={(event) =>
                    setRentangDari(
                      event.target.value
                    )
                  }
                  className={INPUT}
                  aria-label="Tanggal awal"
                />

                <span className="text-sm">s/d</span>

                <input
                  type="date"
                  value={rentangSampai}
                  min={rentangDari}
                  onChange={(event) =>
                    setRentangSampai(
                      event.target.value
                    )
                  }
                  className={INPUT}
                  aria-label="Tanggal akhir"
                />
              </>
            )}

            <button
              type="button"
              onClick={refreshAll}
              disabled={!periode}
              title="Segarkan semua data"
              aria-label="Segarkan semua data"
              className={`${INPUT} p-2.5 disabled:opacity-50`}
            >
              <RefreshCw
                className={`h-4 w-4 ${
                  laporanFeed.loading ||
                  aiFeed.loading
                    ? "animate-spin"
                    : ""
                }`}
              />
            </button>

          </div>

        </header>

        <p className="text-xs text-[#71839c]">
          {periode
            ? `Periode: ${formatTanggalIso(
                periode.dari
              )} – ${formatTanggalIso(
                periode.sampai
              )} (WIB)`
            : "Periode tanggal belum valid."}
        </p>

        {/* INVALID PERIOD */}

        {!periode && (
          <ErrorState
            message="Pilih periode tanggal yang valid."
            retry={refreshAll}
          />
        )}

        {periode && (
          <>

            {/* =========================================
                AI MONITORING SUMMARY
            ========================================== */}

            <section className="space-y-4">

              <div className="flex flex-wrap items-center justify-between gap-3">

                <div>
                  <h2 className="text-lg font-bold text-[#193652]">
                    Ringkasan Incident Alert AI
                  </h2>

                  <p className="mt-1 text-xs text-[#71839c]">
                    Indikasi isyarat bantuan yang terdeteksi
                    dari CCTV pada periode terpilih.
                  </p>
                </div>

                <Link
                  href="/satgas-ppks/monitoring-cctv"
                  className={LINK_BUTTON}
                >
                  <Video className="h-4 w-4" />
                  Monitoring CCTV
                </Link>

              </div>

              {aiFeed.error && (
                <ErrorState
                  message={
                    ai
                      ? "Pembaruan AI gagal. Menampilkan data terakhir."
                      : "Data Incident Alert belum dapat dimuat."
                  }
                  retry={aiFeed.refresh}
                />
              )}

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

                <StatCard
                  label="Total Incident Alert"
                  value={aiSummary?.total ?? "—"}
                  description="Seluruh indikasi pada periode terpilih"
                  icon={Siren}
                  color="bg-teal-50 text-[#107b73]"
                />

                <StatCard
                  label="Menunggu Verifikasi"
                  value={aiSummary?.pending ?? "—"}
                  description="Indikasi perlu ditinjau petugas"
                  icon={Clock}
                  color="bg-amber-50 text-amber-600"
                />

                <StatCard
                  label="Indikasi Terverifikasi"
                  value={
                    aiSummary?.terverifikasi ?? "—"
                  }
                  description="Indikasi sudah ditinjau dan diverifikasi"
                  icon={ShieldCheck}
                  color="bg-emerald-50 text-emerald-600"
                />

                <StatCard
                  label="Indikasi Ditolak"
                  value={aiSummary?.ditolak ?? "—"}
                  description="Indikasi tidak diterima saat pemeriksaan"
                  icon={XCircle}
                  color="bg-red-50 text-red-600"
                />

              </div>

            </section>

            {/* =========================================
                LATEST INCIDENT ALERTS
            ========================================== */}

            <section className={CARD}>

              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

                <div>
                  <h2 className="font-bold text-[#193652]">
                    Incident Alert AI Terbaru
                  </h2>

                  <p className="mt-1 text-xs text-[#71839c]">
                    {ai
                      ? `${latestAlerts.length} dari ${aiSummary?.total ?? 0} alert pada periode terpilih`
                      : "Memuat data Incident Alert..."}
                  </p>
                </div>

                <Link
                  href="/satgas-ppks/incident-alert"
                  className={LINK_BUTTON}
                >
                  Lihat Semua
                  <ArrowRight className="h-4 w-4" />
                </Link>

              </div>

              <div className="mb-4 flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">
                <ShieldCheck className="h-4 w-4 shrink-0" />

                <p>
                  Skor AI merupakan tingkat kemiripan
                  gesture, bukan bukti terjadinya kekerasan.
                  Pemeriksaan petugas tetap diperlukan.
                </p>
              </div>

              {!ai ? (
                <EmptyState
                  text={
                    aiFeed.error
                      ? "Data AI belum tersedia."
                      : "Memuat Incident Alert..."
                  }
                />
              ) : latestAlerts.length === 0 ? (
                <EmptyState text="Belum ada Incident Alert AI pada periode ini." />
              ) : (
                <div className="overflow-x-auto">

                  <table className="w-full min-w-[820px] text-left text-sm">

                    <thead className="bg-[#f5f8fb] text-xs text-[#52677f]">
                      <tr>
                        <th className="px-4 py-3">
                          Kamera / lokasi
                        </th>

                        <th className="px-4 py-3">
                          Waktu deteksi
                        </th>

                        <th className="px-4 py-3">
                          Skor gesture
                        </th>

                        <th className="px-4 py-3">
                          Observasi
                        </th>

                        <th className="px-4 py-3">
                          Status
                        </th>

                        <th className="px-4 py-3">
                          Aksi
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {latestAlerts.map((alert) => {
                        const status =
                          STATUS_ALERT[
                            alert.statusVerifikasi
                          ];

                        return (
                          <tr
                            key={alert.idIncident}
                            className="border-b border-[#eef3f7]"
                          >

                            <td className="px-4 py-4">

                              <div className="flex items-center gap-3">

                                <span className="rounded-lg bg-teal-50 p-2 text-[#107b73]">
                                  <Video className="h-5 w-5" />
                                </span>

                                <div>
                                  <p className="font-bold text-[#193652]">
                                    {alert.kodeKamera}
                                  </p>

                                  <p className="mt-1 text-xs text-[#71839c]">
                                    {alert.lokasi}
                                  </p>
                                </div>

                              </div>

                            </td>

                            <td className="px-4 py-4 text-xs text-[#52677f]">
                              {formatWaktu(
                                alert.waktuDeteksi
                              )}
                            </td>

                            <td className="px-4 py-4 font-bold text-[#193652]">
                              {(
                                alert.confidence * 100
                              ).toFixed(1)}%
                            </td>

                            <td className="px-4 py-4">
                              {alert.observasiCount}
                            </td>

                            <td className="px-4 py-4">

                              <span
                                className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${
                                  status?.kelas ??
                                  "border-slate-200 bg-slate-50"
                                }`}
                              >
                                {status?.label ??
                                  alert.statusVerifikasi}
                              </span>

                            </td>

                            <td className="px-4 py-4">

                              <Link
                                href={`/satgas-ppks/incident-alert?id=${encodeURIComponent(
                                  alert.idIncident
                                )}`}
                                className={LINK_BUTTON}
                              >
                                Lihat detail
                              </Link>

                            </td>

                          </tr>
                        );
                      })}
                    </tbody>

                  </table>

                </div>
              )}

              {ai && (
                <p className="mt-4 text-right text-xs text-[#71839c]">
                  Diperbarui:{" "}
                  {formatWaktu(
                    ai.diperbaruiPada
                  )}
                </p>
              )}

            </section>

            {/* =========================================
                FORMAL REPORT SUMMARY
            ========================================== */}

            <section className="space-y-4">

              <div>
                <h2 className="text-lg font-bold text-[#193652]">
                  Ringkasan Laporan Formal
                </h2>

                <p className="mt-1 text-xs text-[#71839c]">
                  Laporan kasus yang tercatat dalam sistem
                  penanganan Satgas PPKS.
                </p>
              </div>

              {laporanFeed.error && (
                <ErrorState
                  message={
                    laporan
                      ? "Pembaruan laporan gagal. Menampilkan data terakhir."
                      : "Data laporan formal belum dapat dimuat."
                  }
                  retry={laporanFeed.refresh}
                />
              )}

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

                <StatCard
                  label="Laporan Masuk"
                  value={reportSummary?.masuk ?? "—"}
                  description={
                    reportSummary
                      ? `${
                          reportSummary.masuk -
                          reportSummary.masukPeriodeSebelumnya
                        } dari periode sebelumnya`
                      : "Memuat data laporan"
                  }
                  icon={FileText}
                  color="bg-teal-50 text-[#107b73]"
                />

                <StatCard
                  label="Perlu Diverifikasi"
                  value={
                    reportSummary?.perluVerifikasi ??
                    "—"
                  }
                  description={
                    reportSummary
                      ? `${reportSummary.perluVerifikasiUrgensiTinggi} berurgensi tinggi`
                      : "Memuat data verifikasi"
                  }
                  icon={Clock}
                  color="bg-amber-50 text-amber-600"
                />

                <StatCard
                  label="Sedang Ditangani"
                  value={
                    reportSummary?.sedangDitangani ??
                    "—"
                  }
                  description={
                    reportSummary
                      ? `${reportSummary.diverifikasi} diverifikasi · ${reportSummary.ditangani} ditangani`
                      : "Memuat data penanganan"
                  }
                  icon={Search}
                  color="bg-blue-50 text-blue-600"
                />

                <StatCard
                  label="Laporan Ditutup"
                  value={
                    reportSummary?.selesai ?? "—"
                  }
                  description="Laporan selesai atau berstatus tidak valid"
                  icon={CheckCircle}
                  color="bg-emerald-50 text-emerald-600"
                />

              </div>

            </section>

            {/* =========================================
                REPORT TREND AND DISTRIBUTION
            ========================================== */}

            {laporan && (

              <>

                <div className="grid gap-6 lg:grid-cols-3">

                  <section
                    className={`${CARD} lg:col-span-2`}
                  >
                    <h2 className="font-bold text-[#193652]">
                      Tren laporan kasus
                    </h2>

                    <p className="mb-5 mt-1 text-xs text-[#71839c]">
                      Jumlah laporan formal per{" "}
                      {laporan.tren.satuan}.
                    </p>

                    <GrafikTren
                      tren={laporan.tren}
                    />
                  </section>

                  <section className={CARD}>

                    <h2 className="font-bold text-[#193652]">
                      Distribusi laporan
                    </h2>

                    <p className="mb-5 mt-1 text-xs text-[#71839c]">
                      Berdasarkan status, kategori, dan lokasi.
                    </p>

                    <DistribusiDonat
                      distribusi={
                        laporan.distribusi
                      }
                    />

                  </section>

                </div>

                {/* =====================================
                    LATEST FORMAL REPORTS
                ====================================== */}

                <section className={CARD}>

                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

                    <div>
                      <h2 className="font-bold text-[#193652]">
                        Laporan kasus terbaru
                      </h2>

                      <p className="mt-1 text-xs text-[#71839c]">
                        Lima laporan terakhir pada periode
                        terpilih.
                      </p>
                    </div>

                    <Link
                      href="/satgas-ppks/daftar-laporan"
                      className={LINK_BUTTON}
                    >
                      Lihat semua laporan
                      <ArrowRight className="h-4 w-4" />
                    </Link>

                  </div>

                  {!laporan.laporanTerbaru.length ? (
                    <EmptyState text="Belum ada laporan formal pada periode ini." />
                  ) : (
                    <div className="overflow-x-auto">

                      <table className="w-full min-w-[700px] text-left text-sm">

                        <thead className="bg-[#f5f8fb] text-xs text-[#52677f]">
                          <tr>
                            <th className="p-3">
                              Nomor Kasus
                            </th>

                            <th className="p-3">
                              Kategori
                            </th>

                            <th className="p-3">
                              Lokasi
                            </th>

                            <th className="p-3">
                              Tanggal
                            </th>

                            <th className="p-3">
                              Urgensi
                            </th>

                            <th className="p-3">
                              Status
                            </th>
                          </tr>
                        </thead>

                        <tbody>
                          {laporan.laporanTerbaru.map(
                            (item) => (
                              <tr
                                key={item.idLaporan}
                                className="border-b border-[#eef3f7]"
                              >
                                <td className="p-3 font-semibold text-[#193652]">
                                  {item.nomorKasus}
                                </td>

                                <td className="p-3">
                                  {item.kategori}
                                </td>

                                <td className="p-3">
                                  {item.lokasi}
                                </td>

                                <td className="p-3 text-xs">
                                  {formatTanggal(
                                    item.createdAt
                                  )}
                                </td>

                                <td className="p-3 text-xs font-semibold">
                                  {item.tingkatUrgensi}
                                </td>

                                <td className="p-3">
                                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">
                                    {STATUS_LAPORAN[
                                      item.status
                                    ] ?? item.status}
                                  </span>
                                </td>

                              </tr>
                            )
                          )}
                        </tbody>

                      </table>

                    </div>
                  )}

                </section>

                {/* =====================================
                    RECENT CASE ACTIVITIES
                ====================================== */}

                <section className={CARD}>

                  <div className="mb-4 flex items-center justify-between gap-3">

                    <div>
                      <h2 className="font-bold text-[#193652]">
                        Aktivitas terbaru
                      </h2>

                      <p className="mt-1 text-xs text-[#71839c]">
                        Riwayat penanganan kasus terbaru
                        dari seluruh periode.
                      </p>
                    </div>

                    <Link
                      href="/satgas-ppks/riwayat-penanganan"
                      className={LINK_BUTTON}
                    >
                      Lihat Riwayat
                    </Link>

                  </div>

                  {!laporan.aktivitasTerbaru.length ? (
                    <EmptyState text="Belum ada aktivitas penanganan." />
                  ) : (
                    <ul className="space-y-4">

                      {laporan.aktivitasTerbaru.map(
                        (item) => (
                          <li
                            key={item.idRiwayat}
                            className="flex gap-3 rounded-xl border border-[#eef3f7] p-4"
                          >

                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#107b73]">
                              <History className="h-5 w-5" />
                            </span>

                            <div>
                              <p className="font-semibold text-[#193652]">
                                {item.jenisAktivitas}
                              </p>

                              <p className="mt-1 text-xs text-[#52677f]">
                                Kasus {item.nomorKasus} ·{" "}
                                {item.petugas}
                              </p>

                              <p className="mt-1 text-xs text-[#71839c]">
                                {formatWaktu(
                                  item.createdAt
                                )}
                              </p>
                            </div>

                          </li>
                        )
                      )}

                    </ul>
                  )}

                </section>

                <p className="text-right text-xs text-[#71839c]">
                  Data laporan diperbarui:{" "}
                  {formatWaktu(
                    laporan.diperbaruiPada
                  )}
                </p>

              </>

            )}

            {!laporan && laporanFeed.loading && (
              <EmptyState text="Memuat statistik laporan formal..." />
            )}

          </>
        )}

      </div>
    </SatgasFrame>
  );
}
