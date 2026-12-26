"use client";

import { useMemo, useState, type ReactNode } from "react";

import type { StatistikKasusData } from "@/app/api/satgas-ppks/statistik-kasus/route";
import {
  URUTAN_STATUS,
  type SatuanTren,
  type StatusLaporan,
  type TitikTren,
} from "@/app/api/satgas-ppks/statistik-kasus/hitung";
import SatgasFrame from "../../components/SatgasFrame";
import { useAiPolling } from "../../components/useAiPolling";
import {
  ArrowRight,
  BarChart2,
  CheckCircle,
  ClipboardCheck,
  Clock,
  FileText,
  RefreshCw,
  Search,
} from "../../components/icons";

/* =====================================================
   KONFIGURASI & UTILITAS TANGGAL (WIB)
===================================================== */

const CARD = "rounded-2xl border border-[#e5edf2] bg-white p-5";
const INPUT =
  "w-full rounded-xl border border-[#dce7ed] bg-white px-3 py-2.5 text-sm text-[#193652] outline-none focus:border-[#107b73]";

const LABEL_STATUS: Record<StatusLaporan, string> = {
  DITERIMA: "Diterima",
  DIVERIFIKASI: "Diverifikasi",
  DITANGANI: "Ditangani",
  SELESAI: "Selesai",
  TIDAK_VALID: "Tidak valid",
};

const WARNA_STATUS: Record<StatusLaporan, string> = {
  DITERIMA: "bg-[#2563eb]",
  DIVERIFIKASI: "bg-[#7c3aed]",
  DITANGANI: "bg-[#d97706]",
  SELESAI: "bg-[#16a34a]",
  TIDAK_VALID: "bg-[#dc2626]",
};

const PILIHAN_SATUAN: { value: SatuanTren; label: string; legenda: string }[] = [
  { value: "bulan", label: "Bulanan", legenda: "Jumlah kasus per bulan" },
  { value: "semester", label: "Semesteran", legenda: "Jumlah kasus per semester" },
  { value: "tahun", label: "Tahunan", legenda: "Jumlah kasus per tahun" },
];

function hariIniWib() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function tanggalUTC(tahun: number, bulan: number, hari: number) {
  return new Date(Date.UTC(tahun, bulan, hari)).toISOString().slice(0, 10);
}

function formatTanggalIso(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(`${iso}T00:00:00+07:00`));
}

type Rentang = { dari: string; sampai: string };
type OpsiPeriode = { value: string; label: string; rentang: Rentang };

// Pilihan periode perbandingan: 6 semester akademik terakhir + 5 tahun terakhir.
// Semester mengikuti Dashboard: Ganjil = Agu–Jan, Genap = Feb–Jul.
function daftarOpsiPeriode(today: string): OpsiPeriode[] {
  const tahun = Number(today.slice(0, 4));
  const bulan = Number(today.slice(5, 7));
  let tahunAwal = bulan >= 8 ? tahun : tahun - 1;
  let jenis: "ganjil" | "genap" = bulan >= 8 || bulan === 1 ? "ganjil" : "genap";

  const semester: OpsiPeriode[] = [];
  for (let i = 0; i < 6; i++) {
    semester.push({
      value: `s:${tahunAwal}-${jenis}`,
      label: `Semester ${jenis === "ganjil" ? "Ganjil" : "Genap"} ${tahunAwal}/${tahunAwal + 1}`,
      rentang:
        jenis === "ganjil"
          ? { dari: `${tahunAwal}-08-01`, sampai: `${tahunAwal + 1}-01-31` }
          : { dari: `${tahunAwal + 1}-02-01`, sampai: `${tahunAwal + 1}-07-31` },
    });
    if (jenis === "genap") jenis = "ganjil";
    else {
      jenis = "genap";
      tahunAwal -= 1;
    }
  }

  const tahunan: OpsiPeriode[] = Array.from({ length: 5 }, (_, i) => ({
    value: `t:${tahun - i}`,
    label: `Tahun ${tahun - i}`,
    rentang: { dari: `${tahun - i}-01-01`, sampai: `${tahun - i}-12-31` },
  }));

  return [...semester, ...tahunan];
}

/* =====================================================
   KOMPONEN KECIL
===================================================== */

function KepalaKartu({
  label,
  judul,
  deskripsi,
  kanan,
}: {
  label: string;
  judul: string;
  deskripsi: string;
  kanan?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#107b73]">{label}</p>
        <h2 className="mt-1 text-base font-bold text-[#193652]">{judul}</h2>
        <p className="mt-0.5 text-xs text-[#71839c]">{deskripsi}</p>
      </div>
      {kanan}
    </div>
  );
}

function KotakKosong({ teks }: { teks: string }) {
  return (
    <div className="rounded-xl bg-[#f5f8fb] px-4 py-8 text-center text-sm text-[#71839c]">{teks}</div>
  );
}

function Bar({ persen, warna }: { persen: number; warna: string }) {
  return (
    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#eef3f7]">
      <div className={`h-full rounded-full ${warna}`} style={{ width: `${Math.min(100, Math.max(0, persen))}%` }} />
    </div>
  );
}

function teksSelisih(selisih: number) {
  if (selisih > 0) return `+${selisih} kasus`;
  if (selisih < 0) return `${selisih} kasus`;
  return "tetap";
}

// Kenaikan kasus diberi warna merah (perlu perhatian), penurunan hijau.
function kelasSelisih(selisih: number) {
  if (selisih > 0) return "border-red-200 bg-red-50 text-red-700";
  if (selisih < 0) return "border-emerald-200 bg-emerald-50 text-emerald-700";
  return "border-[#e5edf2] bg-[#f5f8fb] text-[#71839c]";
}

/* =====================================================
   GRAFIK TREN
===================================================== */

function GrafikTren({ tren, satuan }: { tren: TitikTren[]; satuan: SatuanTren }) {
  // Rasio lebar:tinggi dibuat lebar agar grafik tidak terlalu tinggi di layar besar.
  const width = 1200;
  const height = 280;
  const left = 40;
  const right = 24;
  const top = 30;
  const bottom = 32;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;

  const maksimum = Math.ceil(Math.max(4, ...tren.map((t) => t.jumlah)) / 4) * 4;
  const titik = tren.map((t, i) => ({
    ...t,
    x: left + (tren.length === 1 ? chartWidth / 2 : (i / (tren.length - 1)) * chartWidth),
    y: top + chartHeight - (t.jumlah / maksimum) * chartHeight,
  }));

  const garis = titik.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  const dasar = top + chartHeight;
  const area = `${garis} L${titik[titik.length - 1].x},${dasar} L${titik[0].x},${dasar} Z`;
  const langkahLabel = Math.max(1, Math.ceil(titik.length / 10));
  const tampilkanAngka = titik.length <= 24;

  return (
    // Di layar kecil grafik bisa digeser ke samping supaya tulisan tidak mengecil.
    <div className="overflow-x-auto">
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full min-w-160"
      role="img"
      aria-label={`Grafik tren jumlah kasus per ${satuan}`}
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const y = top + (chartHeight / 4) * i;
        return (
          <g key={i}>
            <line x1={left} x2={width - right} y1={y} y2={y} stroke="#eef3f7" />
            <text x={left - 8} y={y + 4} fontSize="11" textAnchor="end" fill="#94a3b8">
              {(maksimum / 4) * (4 - i)}
            </text>
          </g>
        );
      })}

      <path d={area} fill="#107b73" fillOpacity="0.08" />
      <path d={garis} fill="none" stroke="#107b73" strokeWidth="2.5" strokeLinejoin="round" />

      {titik.map((p, i) => (
        <g key={p.kunci}>
          <circle cx={p.x} cy={p.y} r="4" fill="white" stroke="#107b73" strokeWidth="2">
            <title>{`${p.label}: ${p.jumlah} kasus`}</title>
          </circle>
          {tampilkanAngka && (
            <text x={p.x} y={p.y - 10} fontSize="11" fontWeight="600" textAnchor="middle" fill="#193652">
              {p.jumlah}
            </text>
          )}
          {i % langkahLabel === 0 && (
            <text x={p.x} y={height - 8} fontSize="11" textAnchor="middle" fill="#71839c">
              {p.label}
            </text>
          )}
        </g>
      ))}
    </svg>
    </div>
  );
}

/* =====================================================
   HALAMAN UTAMA
===================================================== */

export default function StatistikKasus({ satgas }: { satgas: { name: string; initials: string } }) {
  const today = useMemo(() => hariIniWib(), []);
  const opsiPeriode = useMemo(() => daftarOpsiPeriode(today), [today]);

  // Bawaan: 6 bulan terakhir (awal bulan, 5 bulan lalu s/d hari ini).
  const awalBawaan = useMemo(() => {
    const tahun = Number(today.slice(0, 4));
    const bulan = Number(today.slice(5, 7));
    return tanggalUTC(tahun, bulan - 1 - 5, 1);
  }, [today]);

  const [inputDari, setInputDari] = useState(awalBawaan);
  const [inputSampai, setInputSampai] = useState(today);
  const [diterapkan, setDiterapkan] = useState<Rentang>({ dari: awalBawaan, sampai: today });
  const [satuan, setSatuan] = useState<SatuanTren>("bulan");
  const [periodePertama, setPeriodePertama] = useState(opsiPeriode[1].value);
  const [periodeKedua, setPeriodeKedua] = useState(opsiPeriode[0].value);

  const inputValid = Boolean(inputDari && inputSampai && inputDari <= inputSampai);
  const opsiPertama = opsiPeriode.find((o) => o.value === periodePertama) ?? opsiPeriode[1];
  const opsiKedua = opsiPeriode.find((o) => o.value === periodeKedua) ?? opsiPeriode[0];

  const url = useMemo(() => {
    const q = new URLSearchParams({
      dari: diterapkan.dari,
      sampai: diterapkan.sampai,
      satuan,
      p1Dari: opsiPertama.rentang.dari,
      p1Sampai: opsiPertama.rentang.sampai,
      p2Dari: opsiKedua.rentang.dari,
      p2Sampai: opsiKedua.rentang.sampai,
    });
    return `/api/satgas-ppks/statistik-kasus?${q.toString()}`;
  }, [diterapkan, satuan, opsiPertama, opsiKedua]);

  const feed = useAiPolling<StatistikKasusData>(url, 60_000);
  const data = feed.data;

  function terapkanFilter() {
    if (inputValid) setDiterapkan({ dari: inputDari, sampai: inputSampai });
  }

  const legenda = PILIHAN_SATUAN.find((p) => p.value === satuan)?.legenda ?? "";
  const perbandingan = data?.perbandingan ?? null;
  const maksPerbandingan = perbandingan ? Math.max(1, perbandingan.jumlahPertama, perbandingan.jumlahKedua) : 1;
  const rekap = data?.rekap;
  const persenDari = (n: number) => (rekap && rekap.diterima ? Math.round((n / rekap.diterima) * 100) : 0);

  return (
    <SatgasFrame satgas={satgas} jejak={[{ label: "Statistik Kasus" }]} judul="Statistik Kasus">
      <div className="mx-auto max-w-[1600px] space-y-6">
        {/* JUDUL */}
        <header>
          <h1 className="text-2xl font-black text-[#193652]">Statistik Kasus</h1>
          <p className="mt-1 text-sm text-[#71839c]">
            Analisis tren, perbandingan periode, dan rekapitulasi penanganan kasus.
          </p>
        </header>

        {/* FILTER PERIODE */}
        <section className={CARD} aria-labelledby="judul-filter">
          <div className="mb-4 flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e7f5f2] text-[#107b73]">
              <Clock className="h-5 w-5" />
            </span>
            <div>
              <h2 id="judul-filter" className="text-sm font-bold text-[#193652]">
                Filter Periode Statistik
              </h2>
              <p className="mt-0.5 text-xs text-[#71839c]">
                Pilih rentang tanggal untuk tren dan rekapitulasi penanganan.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#34495c]">Periode awal</span>
              <input
                type="date"
                value={inputDari}
                max={inputSampai || undefined}
                onChange={(e) => setInputDari(e.target.value)}
                className={INPUT}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#34495c]">Periode akhir</span>
              <input
                type="date"
                value={inputSampai}
                min={inputDari || undefined}
                onChange={(e) => setInputSampai(e.target.value)}
                className={INPUT}
              />
            </label>
            <button
              type="button"
              onClick={terapkanFilter}
              disabled={!inputValid}
              className="inline-flex h-10.5 items-center justify-center gap-2 rounded-xl bg-[#107b73] px-5 text-sm font-semibold text-white hover:bg-[#0d6760] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Search className="h-4 w-4" />
              Terapkan Filter
            </button>
          </div>

          <p className="mt-3 flex items-center gap-2 text-xs text-[#71839c]">
            {inputValid ? (
              <>
                Statistik ditampilkan untuk periode:{" "}
                <span className="font-semibold text-[#193652]">
                  {formatTanggalIso(diterapkan.dari)} – {formatTanggalIso(diterapkan.sampai)}
                </span>
              </>
            ) : (
              <span className="text-red-600">Periode awal tidak boleh setelah periode akhir.</span>
            )}
            <button
              type="button"
              onClick={feed.refresh}
              title="Muat ulang data"
              aria-label="Muat ulang data"
              className="ml-auto rounded-lg p-1.5 text-[#71839c] hover:bg-[#f0f4f8] hover:text-[#107b73]"
            >
              <RefreshCw className={`h-4 w-4 ${feed.loading ? "animate-spin" : ""}`} />
            </button>
          </p>
        </section>

        {feed.error && !data && (
          <div role="alert" className="flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <span>Statistik kasus belum dapat dimuat. {feed.error}</span>
            <button type="button" onClick={feed.refresh} className="shrink-0 font-semibold underline">
              Coba lagi
            </button>
          </div>
        )}

        {!data && feed.loading && (
          <div className="space-y-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-56 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        )}

        {data && (
          <div className={`space-y-6 transition-opacity ${feed.loading ? "opacity-60" : ""}`}>
            {/* TREN KASUS */}
            <section className={CARD} aria-labelledby="judul-tren">
              <KepalaKartu
                label="Analisis Tren"
                judul="Tren Kasus"
                deskripsi="Jumlah kasus berdasarkan waktu pelaporan dalam periode terpilih."
                kanan={
                  <div className="rounded-xl bg-[#e7f5f2] px-4 py-2 text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-[#107b73]">Total</p>
                    <p className="text-2xl font-black text-[#193652]">{data.total}</p>
                  </div>
                }
              />

              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-xs text-[#71839c]">
                  <span className="h-0.5 w-5 rounded bg-[#107b73]" />
                  {legenda}
                </span>
                <div className="inline-flex rounded-xl bg-[#f0f4f8] p-1" role="tablist" aria-label="Satuan tren">
                  {PILIHAN_SATUAN.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      role="tab"
                      aria-selected={satuan === p.value}
                      onClick={() => setSatuan(p.value)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        satuan === p.value ? "bg-white text-[#107b73] shadow-sm" : "text-[#60748b] hover:text-[#193652]"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {data.total === 0 ? (
                <KotakKosong teks="Belum ada kasus pada periode ini." />
              ) : (
                <>
                  <GrafikTren tren={data.tren} satuan={satuan} />
                  {data.tren.length > 1 && (
                    <ul className="mt-4 flex flex-wrap gap-2" aria-label="Perubahan antar periode">
                      {data.tren.slice(1).map((t, i) => {
                        const selisih = t.jumlah - data.tren[i].jumlah;
                        return (
                          <li
                            key={t.kunci}
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${kelasSelisih(selisih)}`}
                          >
                            {t.label} · {teksSelisih(selisih)}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}
            </section>

            {/* PERBANDINGAN PERIODE */}
            <section className={CARD} aria-labelledby="judul-perbandingan">
              <KepalaKartu
                label="Perbandingan"
                judul="Perbandingan Periode"
                deskripsi="Bandingkan jumlah kasus antara dua periode."
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#34495c]">Periode pertama</span>
                  <select value={periodePertama} onChange={(e) => setPeriodePertama(e.target.value)} className={INPUT}>
                    {opsiPeriode.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#34495c]">Periode kedua</span>
                  <select value={periodeKedua} onChange={(e) => setPeriodeKedua(e.target.value)} className={INPUT}>
                    {opsiPeriode.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {perbandingan && (
                <div className="mt-4 grid items-stretch gap-3 rounded-2xl bg-[#f5f8fb] p-4 md:grid-cols-[1fr_auto_1fr]">
                  <div className="rounded-xl bg-white p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-[#107b73]">Periode pertama</p>
                    <p className="mt-1 text-3xl font-black text-[#193652]">{perbandingan.jumlahPertama}</p>
                    <p className="mt-1 text-xs text-[#71839c]">
                      kasus · {formatTanggalIso(perbandingan.pertama.dari)} – {formatTanggalIso(perbandingan.pertama.sampai)}
                    </p>
                    <Bar persen={(perbandingan.jumlahPertama / maksPerbandingan) * 100} warna="bg-[#107b73]" />
                  </div>

                  <div
                    className={`flex min-w-42.5 flex-col items-center justify-center rounded-xl border px-4 py-3 text-center ${kelasSelisih(perbandingan.selisih)}`}
                  >
                    <ArrowRight className="h-5 w-5" />
                    <p className="mt-1 text-lg font-black">{teksSelisih(perbandingan.selisih)}</p>
                    <p className="text-xs font-semibold">
                      {perbandingan.persenPerubahan === null
                        ? "Periode pertama belum ada kasus"
                        : `${perbandingan.persenPerubahan > 0 ? "+" : ""}${perbandingan.persenPerubahan.toLocaleString("id-ID")}%`}
                    </p>
                    <p className="mt-1 text-[10px] opacity-80">periode kedua dibanding pertama</p>
                  </div>

                  <div className="rounded-xl bg-white p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-[#193652]">Periode kedua</p>
                    <p className="mt-1 text-3xl font-black text-[#193652]">{perbandingan.jumlahKedua}</p>
                    <p className="mt-1 text-xs text-[#71839c]">
                      kasus · {formatTanggalIso(perbandingan.kedua.dari)} – {formatTanggalIso(perbandingan.kedua.sampai)}
                    </p>
                    <Bar persen={(perbandingan.jumlahKedua / maksPerbandingan) * 100} warna="bg-[#193652]" />
                  </div>
                </div>
              )}
            </section>

            {/* REKAPITULASI PENANGANAN */}
            {rekap && (
              <section className={CARD} aria-labelledby="judul-rekap">
                <KepalaKartu
                  label="Rekap Penanganan"
                  judul="Rekapitulasi Penanganan"
                  deskripsi="Tahapan penanganan kasus pada periode terpilih."
                />

                {rekap.diterima === 0 ? (
                  <KotakKosong teks="Belum ada kasus pada periode ini." />
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      {
                        label: "Diterima",
                        nilai: rekap.diterima,
                        ket:
                          rekap.tidakValid > 0
                            ? `Semua kasus masuk · termasuk ${rekap.tidakValid} tidak valid`
                            : "Semua kasus masuk",
                        icon: FileText,
                        warnaIkon: "bg-[#eff6ff] text-[#2563eb]",
                        warnaBar: "bg-[#2563eb]",
                      },
                      {
                        label: "Diverifikasi",
                        nilai: rekap.diverifikasi,
                        ket: `${persenDari(rekap.diverifikasi)}% dari kasus diterima`,
                        icon: CheckCircle,
                        warnaIkon: "bg-[#f5f3ff] text-[#7c3aed]",
                        warnaBar: "bg-[#7c3aed]",
                      },
                      {
                        label: "Ditangani",
                        nilai: rekap.ditangani,
                        ket: `${persenDari(rekap.ditangani)}% dari kasus diterima`,
                        icon: ClipboardCheck,
                        warnaIkon: "bg-[#fff7ed] text-[#d97706]",
                        warnaBar: "bg-[#d97706]",
                      },
                      {
                        label: "Selesai",
                        nilai: rekap.selesai,
                        ket: `${persenDari(rekap.selesai)}% dari kasus diterima`,
                        icon: BarChart2,
                        warnaIkon: "bg-[#f0fdf4] text-[#16a34a]",
                        warnaBar: "bg-[#16a34a]",
                      },
                    ].map((k) => (
                      <div key={k.label} className="rounded-xl border border-[#e5edf2] p-4">
                        <div className="flex items-center gap-3">
                          <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${k.warnaIkon}`}>
                            <k.icon className="h-4 w-4" />
                          </span>
                          <p className="text-sm font-semibold text-[#52677f]">{k.label}</p>
                        </div>
                        <p className="mt-3 text-3xl font-black text-[#193652]">{k.nilai}</p>
                        <p className="mt-1 text-xs text-[#71839c]">{k.ket}</p>
                        <Bar persen={persenDari(k.nilai)} warna={k.warnaBar} />
                      </div>
                    ))}
                  </div>
                )}

                {/* Jumlah kasus berdasarkan status saat ini (tidak kumulatif) */}
                {rekap.diterima > 0 && (
                  <div className="mt-5 border-t border-[#eef3f7] pt-4">
                    <p className="text-xs font-bold text-[#193652]">Jumlah kasus berdasarkan status saat ini</p>
                    <p className="mt-0.5 text-[11px] text-[#71839c]">
                      Posisi terakhir setiap kasus. Totalnya sama dengan jumlah kasus pada periode ini.
                    </p>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {URUTAN_STATUS.map((status) => (
                        <li
                          key={status}
                          className="flex items-center gap-2 rounded-full border border-[#e5edf2] bg-[#f8fafc] px-3 py-1.5 text-xs"
                        >
                          <span className={`h-2 w-2 rounded-full ${WARNA_STATUS[status]}`} />
                          <span className="text-[#52677f]">{LABEL_STATUS[status]}</span>
                          <span className="font-bold text-[#193652]">{data.perStatus[status]}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            <p className="text-right text-[11px] text-[#71839c]">
              Data diperbarui{" "}
              {new Intl.DateTimeFormat("id-ID", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Jakarta",
              }).format(new Date(data.diperbaruiPada))}{" "}
              WIB
            </p>
          </div>
        )}
      </div>
    </SatgasFrame>
  );
}
