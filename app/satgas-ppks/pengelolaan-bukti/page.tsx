"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useRef, useState, use, type ChangeEvent,
} from "react";
import SatgasFrame from "../components/SatgasFrame";

type RekamanDipilih = {
  nomorKasus: string;
  cctvId: string;
  kodeKamera: string;
  lokasi: string;
  tanggalRekaman: string;
  fileUrl: string;
  periodeMulai: string;
  periodeAkhir: string;
};

type BuktiCCTV = {
  idBuktiCCTV: string;
  timestampMulai: string;
  timestampAkhir: string;
  tanggalRekaman: string;
  fileUrl: string | null;
  laporan: { nomorKasus: string };
  cctv: {
    idCCTV: string;
    kodeKamera: string;
    posisi: string;
    lokasi: { namaGedung: string; area: string } | null;
  };
};

const API_BASE = "/api/satgas-ppks";
const MAX_CLIP_SIZE = 20 * 1024 * 1024;
const STEPS = [
  "Pilih rekaman",
  "Tandai timestamp",
  "Tinjau cuplikan",
  "Simpan bukti",
  "Lihat bukti tersimpan",
];
const CARD =
  "rounded-xl border border-[#dce4ea] bg-white shadow-[0_3px_12px_rgba(25,54,82,0.06)]";
const INPUT =
  "mt-1.5 w-full rounded-lg border border-[#dce4ea] bg-white px-3 py-2.5 text-xs text-[#193652] outline-none transition focus:border-[#107b73] focus:ring-2 focus:ring-[#107b73]/10 disabled:bg-[#f5f8fb] disabled:text-[#71839c]";
type QueryValues = Record<string, string | string[] | undefined>;
function getParam(params: QueryValues, names: string[]) {
  for (const name of names) {
    const raw = params[name];
    const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
    if (value) return value;
  }
  return "";
}

function normalizeDate(value: string) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (iso) {
    const [, year, month, day] = iso;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    if (
      date.getUTCFullYear() === Number(year) &&
      date.getUTCMonth() === Number(month) - 1 &&
      date.getUTCDate() === Number(day)
    ) {
      return value;
    }
  }

  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value);
  if (dmy) {
    const [, day, month, year] = dmy;
    return normalizeDate(
      `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`,
    );
  }
  return "";
}

function normalizeDateTime(value: string, date: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const timeOnly = /^(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?$/.exec(trimmed);
  if (timeOnly && date) {
    const [, hour, minute, second = "00"] = timeOnly;
    const result = `${date}T${hour.padStart(2, "0")}:${minute}:${second}`;
    return Number(hour) < 24 && Number(minute) < 60 && Number(second) < 60
      ? result
      : "";
  }

  const dateTime = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(
    trimmed,
  );
  if (!dateTime || normalizeDate(dateTime[1]) !== date) return "";
  const [, , hour, minute, second = "00"] = dateTime;
  if (Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) return "";
  return `${date}T${hour}:${minute}:${second}`;
}

function contextFromSearchParams(params: QueryValues): RekamanDipilih {
  const tanggalRekaman = normalizeDate(
    getParam(params, ["tanggalRekaman", "tanggal"]),
  );
  const periodeMulai = normalizeDateTime(
    getParam(params, [
      "periodeMulai",
      "periodeAwal",
      "waktuMulai",
      "jamMulai",
      "timestampRekamanMulai",
      "timestampMulai",
      "recordingStart",
    ]),
    tanggalRekaman,
  );
  const periodeAkhir = normalizeDateTime(
    getParam(params, [
      "periodeAkhir",
      "waktuAkhir",
      "waktuSelesai",
      "jamAkhir",
      "jamSelesai",
      "timestampRekamanAkhir",
      "timestampAkhir",
      "recordingEnd",
    ]),
    tanggalRekaman,
  );

  return {
    nomorKasus: getParam(params, ["nomorKasus"]),
    cctvId: getParam(params, ["cctvId"]),
    kodeKamera: getParam(params, ["kodeKamera", "cameraCode"]),
    lokasi: getParam(params, ["lokasi", "namaLokasi", "location"]),
    tanggalRekaman,
    fileUrl: getParam(params, ["fileUrl"]),
    periodeMulai,
    periodeAkhir,
  };
}

function formatInputDateTime(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function timestampForApi(value: string) {
  const date = new Date(value);
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const pad = (part: number) => String(Math.abs(part)).padStart(2, "0");
  const offset = `${sign}${pad(Math.trunc(offsetMinutes / 60))}:${pad(offsetMinutes % 60)}`;
  const timestamp = value.length === 16 ? `${value}:00` : value;
  return `${timestamp}${offset}`;
}

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value || "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatClock(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

function durationLabel(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  const wholeSeconds = Math.round(seconds);
  const hours = Math.floor(wholeSeconds / 3600);
  const minutes = Math.floor((wholeSeconds % 3600) / 60);
  const remainder = wholeSeconds % 60;
  if (hours) return `${hours} jam ${minutes} menit`;
  if (minutes) return `${minutes} menit${remainder ? ` ${remainder} detik` : ""}`;
  return `${remainder} detik`;
}

function formatBytes(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

function responseMessage(body: unknown, fallback: string) {
  if (
    typeof body === "object" &&
    body !== null &&
    "message" in body &&
    typeof body.message === "string"
  ) {
    return body.message;
  }
  return fallback;
}

async function readJson(response: Response) {
  try {
    return (await response.json()) as unknown;
  } catch {
    throw new Error(
      `Respons server tidak dapat dibaca (HTTP ${response.status}).`,
    );
  }
}

function Icon({
  name,
  className = "h-4 w-4",
}: {
  name: "back" | "info" | "clock" | "play" | "check" | "download" | "video";
  className?: string;
}) {
  const paths = {
    back: <path d="m14 6-6 6 6 6" />,
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5m0-8h.01" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    play: <path d="m9 6 10 6-10 6V6Z" />,
    check: <path d="m5 12 4 4L19 6" />,
    download: (
      <>
        <path d="M12 3v12m-5-5 5 5 5-5" />
        <path d="M5 17v4h14v-4" />
      </>
    ),
    video: (
      <>
        <rect x="3" y="5" width="13" height="14" rx="2" />
        <path d="m16 10 5-3v10l-5-3" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

export default function PengelolaanBuktiCCTVPage({
  searchParams,
}: {
  searchParams: Promise<QueryValues>;
}) {
  const router = useRouter();
  const query = use(searchParams);
  const recording = useMemo(() => contextFromSearchParams(query), [query]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [satgas, setSatgas] = useState<{ name: string; initials: string } | null>(
    null,
  );
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [timestampMulai, setTimestampMulai] = useState("");
  const [timestampAkhir, setTimestampAkhir] = useState("");
  const [videoReady, setVideoReady] = useState(false);
  const [sourceDuration, setSourceDuration] = useState(0);
  const [videoError, setVideoError] = useState("");
  const [buktiId, setBuktiId] = useState("");
  const [clip, setClip] = useState<Blob | null>(null);
  const [clipUrl, setClipUrl] = useState("");
  const [clipError, setClipError] = useState("");
  const [isMarking, setIsMarking] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);
  const [evidence, setEvidence] = useState<BuktiCCTV[]>([]);
  const [evidenceLoading, setEvidenceLoading] = useState(true);
  const [evidenceError, setEvidenceError] = useState("");
  const [refreshEvidence, setRefreshEvidence] = useState(0);
  const [selectedEvidence, setSelectedEvidence] = useState<BuktiCCTV | null>(null);
  const [clipBusy, setClipBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getSession()
      .then((session) => {
        if (!active) return;
        if (!session?.user?.id || session.user.role !== "SATGAS") {
          router.replace(
            `/login?callbackUrl=${encodeURIComponent("/satgas-ppks/pengelolaan-bukti-cctv")}`,
          );
          return;
        }

        const name = session.user.name?.trim() || "Satgas PPKS";
        const initials = name
          .split(/\s+/)
          .slice(0, 2)
          .map((word) => word[0])
          .join("")
          .toUpperCase();
        setSatgas({ name, initials: initials || "SP" });
        setAuthReady(true);
      })
      .catch((error: unknown) => {
        console.error("[PENGELOLAAN_BUKTI_CCTV] Gagal memeriksa session:", error);
        if (active) {
          setAuthError("Sesi Satgas tidak dapat diverifikasi. Silakan masuk kembali.");
          setAuthReady(true);
        }
      });

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!clipUrl) return;
    return () => URL.revokeObjectURL(clipUrl);
  }, [clipUrl]);

  useEffect(() => {
    const controller = new AbortController();
    const evidenceUrl = recording?.nomorKasus
      ? `${API_BASE}/penyimpanan-bukti-cctv?nomorKasus=${encodeURIComponent(recording.nomorKasus)}`
      : `${API_BASE}/penyimpanan-bukti-cctv`;

    Promise.resolve()
      .then(() => {
        if (controller.signal.aborted) return null;
        setEvidenceLoading(true);
        setEvidenceError("");
        return fetch(
          evidenceUrl,
          { signal: controller.signal, cache: "no-store" },
        );
      })
      .then(async (response) => {
        if (!response) return;
        const body = await readJson(response);
        if (!response.ok) {
          throw new Error(
            responseMessage(body, "Daftar bukti CCTV gagal dimuat."),
          );
        }
        if (
          typeof body !== "object" ||
          body === null ||
          !("data" in body) ||
          !Array.isArray(body.data)
        ) {
          throw new Error("Format daftar bukti CCTV dari server tidak valid.");
        }
        setEvidence(body.data as BuktiCCTV[]);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setEvidenceError(
          error instanceof Error
            ? error.message
            : "Daftar bukti CCTV gagal dimuat.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setEvidenceLoading(false);
      });

    return () => controller.abort();
  }, [recording?.nomorKasus, refreshEvidence]);

  const periodStart = recording?.periodeMulai
    ? new Date(recording.periodeMulai)
    : null;
  const periodEnd = recording?.periodeAkhir ? new Date(recording.periodeAkhir) : null;
  const periodStartMs = periodStart?.getTime() ?? Number.NaN;
  const periodEndMs = periodEnd?.getTime() ?? Number.NaN;
  const periodSeconds =
    Number.isFinite(periodStartMs) && Number.isFinite(periodEndMs)
      ? Math.max(0, (periodEndMs - periodStartMs) / 1000)
      : 0;
  const startMs = timestampMulai ? new Date(timestampMulai).getTime() : Number.NaN;
  const endMs = timestampAkhir ? new Date(timestampAkhir).getTime() : Number.NaN;
  const clipSeconds =
    Number.isFinite(startMs) && Number.isFinite(endMs)
      ? Math.max(0, (endMs - startMs) / 1000)
      : 0;
  const relativeStartSeconds =
    Number.isFinite(startMs) && Number.isFinite(periodStartMs)
      ? (startMs - periodStartMs) / 1000
      : 0;
  const relativeEndSeconds =
    Number.isFinite(endMs) && Number.isFinite(periodStartMs)
      ? (endMs - periodStartMs) / 1000
      : periodSeconds;

  const rangeValid = useMemo(() => {
    if (
      !recording ||
      !recording.tanggalRekaman ||
      !recording.periodeMulai ||
      !recording.periodeAkhir ||
      !timestampMulai ||
      !timestampAkhir ||
      !Number.isFinite(startMs) ||
      !Number.isFinite(endMs) ||
      !Number.isFinite(periodStartMs) ||
      !Number.isFinite(periodEndMs)
    ) {
      return false;
    }

    return (
      startMs < endMs &&
      startMs >= periodStartMs &&
      endMs <= periodEndMs &&
      timestampMulai.slice(0, 10) === recording.tanggalRekaman &&
      timestampAkhir.slice(0, 10) === recording.tanggalRekaman
    );
  }, [
    endMs,
    periodEndMs,
    periodStartMs,
    recording,
    startMs,
    timestampAkhir,
    timestampMulai,
  ]);

  const rangeError = useMemo(() => {
    if (!recording?.periodeMulai || !recording.periodeAkhir) {
      return "Periode rekaman tidak diteruskan dari Monitoring CCTV.";
    }
    if (!timestampMulai || !timestampAkhir) {
      return "Pilih timestamp awal dan akhir pada rekaman.";
    }
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
      return "Format timestamp tidak valid.";
    }
    if (
      timestampMulai.slice(0, 10) !== recording.tanggalRekaman ||
      timestampAkhir.slice(0, 10) !== recording.tanggalRekaman
    ) {
      return "Tanggal timestamp harus sama dengan tanggal rekaman.";
    }
    if (startMs >= endMs) {
      return "Timestamp awal harus lebih kecil daripada timestamp akhir.";
    }
    if (startMs < periodStartMs || endMs > periodEndMs) {
      return "Rentang cuplikan harus berada di dalam periode rekaman.";
    }
    if (!videoReady) return "Tunggu sampai metadata video berhasil dimuat.";
    if (!Number.isFinite(sourceDuration) || sourceDuration <= 0) {
      return "Durasi sumber video belum dapat dibaca.";
    }
    if (
      relativeStartSeconds < 0 ||
      relativeEndSeconds > sourceDuration ||
      relativeStartSeconds >= relativeEndSeconds
    ) {
      return "Timestamp yang dipilih berada di luar durasi file video.";
    }
    return "";
  }, [
    endMs,
    periodEndMs,
    periodStartMs,
    recording,
    relativeEndSeconds,
    relativeStartSeconds,
    sourceDuration,
    startMs,
    timestampAkhir,
    timestampMulai,
    videoReady,
  ]);

  const hasRecording = Boolean(
    recording?.nomorKasus &&
      recording.cctvId &&
      recording.tanggalRekaman &&
      recording.fileUrl,
  );
  const savedEvidence = useMemo(
    () => evidence.filter((item) => Boolean(item.fileUrl)),
    [evidence],
  );

  const updateFromSlider = useCallback(
    (field: "start" | "end", event: ChangeEvent<HTMLInputElement>) => {
      if (!Number.isFinite(periodStartMs)) return;
      const seconds = Number(event.target.value);
      const value = formatInputDateTime(new Date(periodStartMs + seconds * 1000));
      if (field === "start") setTimestampMulai(value);
      else setTimestampAkhir(value);
    },
    [periodStartMs],
  );

  const createClip = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !recording || !rangeValid) {
      throw new Error(rangeError || "Sumber video atau rentang cuplikan tidak valid.");
    }
    const mediaVideo = video as HTMLVideoElement & {
      captureStream?: () => MediaStream;
      mozCaptureStream?: () => MediaStream;
    };
    const capture = mediaVideo.captureStream ?? mediaVideo.mozCaptureStream;
    if (typeof capture !== "function") {
      throw new Error(
        "Browser ini tidak mendukung pemrosesan cuplikan dari video. Gunakan browser Chromium terbaru atau sediakan pemroses video di server.",
      );
    }
    if (typeof MediaRecorder === "undefined") {
      throw new Error("Browser ini tidak mendukung MediaRecorder.");
    }

    const mimeType = [
      "video/webm;codecs=vp8,opus",
      "video/webm;codecs=vp8",
      "video/webm",
    ].find((candidate) => MediaRecorder.isTypeSupported(candidate));
    if (!mimeType) {
      throw new Error("Browser tidak menyediakan encoder video WebM yang didukung.");
    }

    const initialPlaybackRate = video.playbackRate;
    const startAt = relativeStartSeconds;
    const endAt = relativeEndSeconds;
    video.pause();
    video.playbackRate = 1;
    video.currentTime = startAt;
    await new Promise<void>((resolve, reject) => {
      if (Math.abs(video.currentTime - startAt) < 0.05) {
        resolve();
        return;
      }
      const timeout = window.setTimeout(() => {
        video.removeEventListener("seeked", onSeeked);
        reject(new Error("Video gagal menuju timestamp awal yang dipilih."));
      }, 10000);
      const onSeeked = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.addEventListener("seeked", onSeeked, { once: true });
    });

    let stream: MediaStream;
    try {
      stream = capture.call(video);
    } catch {
      throw new Error("Browser tidak dapat membaca stream dari video yang dipilih.");
    }
    if (stream.getVideoTracks().length === 0) {
      stream.getTracks().forEach((track) => track.stop());
      throw new Error("Sumber video tidak menghasilkan track video yang dapat diproses.");
    }

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 900_000,
    });
    const chunks: BlobPart[] = [];

    return new Promise<Blob>((resolve, reject) => {
      let completed = false;
      const finish = (error?: Error) => {
        if (completed) return;
        completed = true;
        video.removeEventListener("timeupdate", onTimeUpdate);
        video.removeEventListener("ended", stopRecorder);
        video.pause();
        video.playbackRate = initialPlaybackRate;
        stream.getTracks().forEach((track) => track.stop());
        if (error) reject(error);
      };
      const stopRecorder = () => {
        if (recorder.state !== "inactive") recorder.stop();
      };
      const onTimeUpdate = () => {
        if (video.currentTime >= endAt) stopRecorder();
      };

      recorder.addEventListener("dataavailable", (event) => {
        if (event.data.size) chunks.push(event.data);
      });
      recorder.addEventListener(
        "error",
        () => finish(new Error("Terjadi kesalahan saat merekam cuplikan video.")),
        { once: true },
      );
      recorder.addEventListener(
        "stop",
        () => {
          if (completed) return;
          const output = new Blob(chunks, { type: recorder.mimeType || mimeType });
          if (!output.size) {
            finish(new Error("Pemrosesan tidak menghasilkan file cuplikan."));
            return;
          }
          completed = true;
          video.removeEventListener("timeupdate", onTimeUpdate);
          video.removeEventListener("ended", stopRecorder);
          video.pause();
          video.playbackRate = initialPlaybackRate;
          stream.getTracks().forEach((track) => track.stop());
          resolve(output);
        },
        { once: true },
      );

      video.addEventListener("timeupdate", onTimeUpdate);
      video.addEventListener("ended", stopRecorder, { once: true });
      try {
        recorder.start(250);
        video.play().catch(() => {
          stopRecorder();
          finish(
            new Error(
              "Pemutaran otomatis diblokir browser. Tekan tombol Buat Cuplikan untuk mencoba kembali.",
            ),
          );
        });
      } catch {
        finish(new Error("Perekam video tidak dapat dimulai."));
      }
    });
  }, [
    rangeError,
    rangeValid,
    recording,
    relativeEndSeconds,
    relativeStartSeconds,
  ]);

  const runClipProcessing = useCallback(async () => {
    if (!rangeValid || clipBusy) return;
    setClipBusy(true);
    setIsGenerating(true);
    setClipError("");
    setClip(null);
    setClipUrl("");
    setSaveError("");
    try {
      const output = await createClip();
      setClip(output);
      setClipUrl(URL.createObjectURL(output));
      if (output.size > MAX_CLIP_SIZE) {
        setClipError(
          `File hasil pemrosesan berukuran ${formatBytes(output.size)}. Batas upload bukti adalah 20 MiB; pilih rentang yang lebih pendek dari Monitoring CCTV.`,
        );
      }
    } catch (error) {
      setClipError(
        error instanceof Error
          ? error.message
          : "Cuplikan video gagal diproses.",
      );
    } finally {
      setIsGenerating(false);
      setClipBusy(false);
    }
  }, [clipBusy, createClip, rangeValid]);

  const processClip = useCallback(async () => {
    if (!buktiId) return;
    await runClipProcessing();
  }, [buktiId, runClipProcessing]);

  const handleMark = useCallback(async () => {
    if (!recording || !rangeValid || isMarking || buktiId) return;
    setIsMarking(true);
    setClipError("");
    setSaveError("");
    try {
      const response = await fetch(`${API_BASE}/penandaan-rekaman-cctv`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tanggalRekaman: recording.tanggalRekaman,
          timestampMulai: timestampForApi(timestampMulai),
          timestampAkhir: timestampForApi(timestampAkhir),
          cctvId: recording.cctvId,
          nomorKasus: recording.nomorKasus,
          fileUrl: recording.fileUrl,
        }),
      });
      const body = await readJson(response);
      if (!response.ok) {
        throw new Error(
          responseMessage(body, "Penandaan timestamp gagal disimpan."),
        );
      }
      if (
        typeof body !== "object" ||
        body === null ||
        !("data" in body) ||
        typeof body.data !== "object" ||
        body.data === null ||
        !("idBuktiCCTV" in body.data) ||
        typeof body.data.idBuktiCCTV !== "string" ||
        !body.data.idBuktiCCTV
      ) {
        throw new Error(
          "Penandaan dikirim, tetapi respons tidak menyertakan idBuktiCCTV. Muat ulang daftar bukti untuk memverifikasi sebelum mencoba kembali.",
        );
      }
      const id = body.data.idBuktiCCTV;
      setBuktiId(id);
      setRefreshEvidence((count) => count + 1);
      await runClipProcessing();
    } catch (error) {
      setClipError(
        error instanceof Error
          ? error.message
          : "Penandaan timestamp gagal disimpan.",
      );
    } finally {
      setIsMarking(false);
    }
  }, [
    buktiId,
    isMarking,
    recording,
    rangeValid,
    runClipProcessing,
    timestampAkhir,
    timestampMulai,
  ]);

  const handleSaveClip = useCallback(async () => {
    if (!clip || !buktiId || clip.size > MAX_CLIP_SIZE || isSaving) return;
    setIsSaving(true);
    setSaveError("");
    try {
      const form = new FormData();
      form.append("idBuktiCCTV", buktiId);
      form.append("file", clip, `cuplikan-${buktiId}.webm`);
      const response = await fetch(`${API_BASE}/penyimpanan-bukti-cctv`, {
        method: "POST",
        body: form,
      });
      const body = await readJson(response);
      if (!response.ok) {
        throw new Error(
          responseMessage(body, "Cuplikan CCTV gagal disimpan."),
        );
      }
      if (
        typeof body !== "object" ||
        body === null ||
        !("data" in body) ||
        typeof body.data !== "object" ||
        body.data === null ||
        !("idBuktiCCTV" in body.data) ||
        body.data.idBuktiCCTV !== buktiId
      ) {
        throw new Error(
          "Respons penyimpanan tidak mengonfirmasi record penandaan yang sama. Periksa daftar bukti sebelum mengulangi upload.",
        );
      }
      setSaved(true);
      setRefreshEvidence((count) => count + 1);
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : "Cuplikan CCTV gagal disimpan.",
      );
    } finally {
      setIsSaving(false);
    }
  }, [buktiId, clip, isSaving]);

  const currentStep = saved ? 4 : clip ? 3 : buktiId ? 2 : hasRecording ? 1 : 0;
  const startPercent =
    periodSeconds > 0
      ? Math.min(100, Math.max(0, (relativeStartSeconds / periodSeconds) * 100))
      : 0;
  const endPercent =
    periodSeconds > 0
      ? Math.min(100, Math.max(0, (relativeEndSeconds / periodSeconds) * 100))
      : 100;

  if (!authReady) {
    return (
      <SatgasFrame
        satgas={satgas}
        jejak={[{ label: "Pengelolaan Bukti" }]}
        judul="Pengelolaan Bukti CCTV" >
        <div className={`${CARD} flex min-h-56 items-center justify-center`}>
          <p className="text-sm text-[#71839c]">
            {authError || "Memuat data rekaman..."}
          </p>
        </div>
      </SatgasFrame>
    );
  }

  if (authError) {
    return (
      <SatgasFrame
        satgas={satgas}
        jejak={[{ label: "Pengelolaan Bukti" }]}
        judul="Pengelolaan Bukti CCTV" >
        <section className={`${CARD} px-6 py-10 text-center`}>
          <p role="alert" className="text-sm font-semibold text-[#b42318]">
            {authError}
          </p>
          <Link
            href="/login?callbackUrl=%2Fsatgas-ppks%2Fpengelolaan-bukti-cctv"
            className="mt-4 inline-flex rounded-lg bg-[#107b73] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0b6a63]">
            Masuk kembali
          </Link>
        </section>
      </SatgasFrame>
    );
  }

  return (
    <SatgasFrame
      satgas={satgas}
      jejak={[{ label: "Pengelolaan Bukti" }]}
      judul="Pengelolaan Bukti CCTV">
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-4">
          <Link
            href="/satgas-ppks/monitoring-cctv"
            className="mb-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#107b73] transition hover:text-[#0b625c]">
            <Icon name="back" className="h-3.5 w-3.5" />
            Kembali ke Monitoring CCTV
          </Link>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[#193652] sm:text-2xl">
                Pengelolaan Bukti CCTV
              </h1>
              <p className="mt-1 max-w-3xl text-xs leading-5 text-[#71839c]">
                Pilih rentang rekaman yang relevan, simpan sebagai bukti, dan
                tautkan ke kasus oleh petugas Satgas PPKS yang berwenang.
              </p>
            </div>
          </div>
        </header>

        <div className="mb-3 flex gap-2.5 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-4 py-3">
          <span className="mt-0.5 shrink-0 text-[#2563eb]">
            <Icon name="info" className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[11px] font-bold text-[#193652]">
              Akses bukti CCTV dibatasi
            </p>
            <p className="mt-0.5 text-[10px] leading-4 text-[#71839c]">
              Hanya petugas Satgas PPKS berwenang yang dapat memilih, menyimpan,
              dan melihat bukti. Identitas pelapor dan detail sensitif lain tidak
              ditampilkan.
            </p>
          </div>
        </div>

        <ol
          aria-label="Tahapan pengelolaan bukti CCTV"
          className={`${CARD} mb-4 grid grid-cols-2 gap-2 px-4 py-3 sm:grid-cols-5 sm:gap-1`}>
          {STEPS.map((step, index) => {
            const complete = index < currentStep;
            const active = index === currentStep;
            return (
              <li key={step} className="flex min-w-0 items-center gap-2">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                    complete
                      ? "bg-[#107b73] text-white"
                      : active
                        ? "bg-[#107b73] text-white ring-4 ring-[#107b73]/10"
                        : "bg-[#eef2f6] text-[#8798aa]"
                  }`} >
                  {complete ? <Icon name="check" className="h-3 w-3" /> : index + 1}
                </span>
                <span
                  className={`truncate text-[10px] font-semibold ${
                    active || complete ? "text-[#107b73]" : "text-[#8798aa]"
                  }`} >
                  {step}
                </span>
                {index < STEPS.length - 1 && (
                  <span className="ml-auto hidden h-px flex-1 bg-[#e5edf2] sm:block" />
                )}
              </li>
            );
          })}
        </ol>

        {!hasRecording ? (
          <section className={`${CARD} px-6 py-12 text-center`}>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef6f5] text-[#107b73]">
              <Icon name="video" className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-base font-bold text-[#193652]">
              Belum ada rekaman CCTV yang dipilih
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-xs leading-5 text-[#71839c]">
              Buka Monitoring CCTV, pilih kasus, lokasi, kamera, tanggal, dan
              periode rekaman. Setelah video berhasil ditampilkan, gunakan
              tombol Tandai sebagai Bukti agar informasi rekaman diteruskan ke
              halaman ini.
            </p>
            <Link
              href="/satgas-ppks/monitoring-cctv"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#107b73] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#0b6a63]" >
              <Icon name="back" className="h-3.5 w-3.5" />
              Kembali ke Monitoring CCTV
            </Link>
          </section>
        ) : (
          <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.65fr)_minmax(290px,0.75fr)]">
              <div className="space-y-3">
                <section className={`${CARD} p-4 sm:p-5`}>
                  <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#107b73]">
                        Langkah 2 · Pilih rentang
                      </p>
                      <h2 className="mt-1 text-sm font-bold text-[#193652]">
                        Tentukan Cuplikan Bukti
                      </h2>
                      <p className="mt-1 text-[10px] text-[#71839c]">
                        Tandai waktu awal dan akhir dalam periode rekaman yang
                        tersedia.
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#cce8e4] bg-[#eef8f7] px-3 py-2 text-right">
                      <p className="text-[8px] font-bold uppercase tracking-wide text-[#71839c]">
                        Durasi cuplikan
                      </p>
                      <p className="text-sm font-bold text-[#107b73]">
                        {rangeValid ? durationLabel(clipSeconds) : "—"}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-[10px] font-semibold text-[#52677e]">
                      Timestamp awal
                      <input
                        className={INPUT}
                        type="datetime-local"
                        step="1"
                        min={recording?.periodeMulai}
                        max={recording?.periodeAkhir}
                        value={timestampMulai}
                        disabled={Boolean(buktiId)}
                        onChange={(event) => setTimestampMulai(event.target.value)} />
                    </label>
                    <label className="text-[10px] font-semibold text-[#52677e]">
                      Timestamp akhir
                      <input
                        className={INPUT}
                        type="datetime-local"
                        step="1"
                        min={recording?.periodeMulai}
                        max={recording?.periodeAkhir}
                        value={timestampAkhir}
                        disabled={Boolean(buktiId)}
                        onChange={(event) => setTimestampAkhir(event.target.value)}/>
                    </label>
                  </div>
                  <div className="mt-5 rounded-lg border border-[#e5edf2] bg-[#f9fbfc] px-3 py-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-[10px] font-bold text-[#52677e]">
                        Linimasa rekaman tersedia
                      </p>
                      <span className="text-[9px] text-[#8798aa]">
                        {formatDate(recording?.tanggalRekaman ?? "")}
                      </span>
                    </div>
                    {periodSeconds > 0 ? (
                      <>
                        <div
                          className="relative h-3 rounded-full bg-[#dfe7ed]"
                          aria-label="Rentang waktu rekaman">
                          {rangeValid && (
                            <span
                              className="absolute top-0 h-3 rounded-full bg-[#107b73]"
                              style={{
                                left: `${startPercent}%`,
                                width: `${Math.max(0, endPercent - startPercent)}%`,
                              }} />
                          )}
                        </div>
                        <div className="relative mt-2 h-7">
                          <input
                            aria-label="Atur timestamp awal pada linimasa"
                            type="range"
                            min="0"
                            max={Math.floor(periodSeconds)}
                            step="1"
                            value={Math.min(
                              Math.floor(periodSeconds),
                              Math.max(0, Math.round(relativeStartSeconds)),
                            )}
                            disabled={Boolean(buktiId)}
                            onChange={(event) => updateFromSlider("start", event)}
                            className="absolute inset-0 h-5 w-full cursor-pointer accent-[#107b73] disabled:cursor-not-allowed" />
                          <input
                            aria-label="Atur timestamp akhir pada linimasa"
                            type="range"
                            min="0"
                            max={Math.floor(periodSeconds)}
                            step="1"
                            value={Math.min(
                              Math.floor(periodSeconds),
                              Math.max(0, Math.round(relativeEndSeconds)),
                            )}
                            disabled={Boolean(buktiId)}
                            onChange={(event) => updateFromSlider("end", event)}
                            className="absolute inset-x-0 top-3 h-5 w-full cursor-pointer accent-[#107b73] disabled:cursor-not-allowed" />
                        </div>
                        <div className="flex justify-between text-[8px] text-[#8798aa]">
                          <span>{formatClock(recording?.periodeMulai ?? "")}</span>
                          <span>{formatClock(recording?.periodeAkhir ?? "")}</span>
                        </div>
                      </>
                    ) : (
                      <p className="rounded-md bg-[#fff7ed] px-3 py-2 text-[10px] leading-4 text-[#9a5b13]">
                        Periode rekaman tidak diterima dari Monitoring CCTV.
                        Timestamp tidak dapat ditandai sebelum informasi periode
                        diteruskan.
                      </p>
                    )}
                  </div>
                  {rangeError && (
                    <p
                      className="mt-3 rounded-lg border border-[#fed7aa] bg-[#fff7ed] px-3 py-2 text-[10px] leading-4 text-[#9a5b13]"
                      role="status" >
                      {rangeError}
                    </p>
                  )}
                  {clipError && buktiId && (
                    <p
                      className="mt-3 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[10px] leading-4 text-[#b42318]"
                      role="alert" >
                      {clipError}
                    </p>
                  )}

                  {!buktiId ? (
                    <button
                      type="button"
                      onClick={handleMark}
                      disabled={!rangeValid || isMarking}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#107b73] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#0b6a63] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto" >
                      {isMarking ? "Menyimpan penandaan..." : "Tandai sebagai Bukti"}
                    </button>
                  ) : (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold text-[#107b73]">
                        Timestamp tersimpan · Referensi {buktiId}
                      </p>
                      {!clip && !isGenerating && (
                        <button
                          type="button"
                          onClick={processClip}
                          disabled={!rangeValid || clipBusy}
                          className="rounded-lg border border-[#107b73] px-3 py-2 text-[10px] font-bold text-[#107b73] transition hover:bg-[#eef8f7] disabled:opacity-50">
                          Buat Cuplikan
                        </button>
                      )}
                      {isGenerating && (
                        <span className="text-[10px] font-semibold text-[#71839c]">
                          Memproses video secara nyata... tunggu hingga pemutaran
                          rentang selesai.
                        </span>
                      )}
                    </div>
                  )}
                </section>

                <section className={`${CARD} overflow-hidden`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5edf2] px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-[#16a34a]" />
                      <span className="text-[11px] font-bold text-[#193652]">
                        {recording?.kodeKamera || recording?.cctvId}
                      </span>
                      <span className="text-[9px] text-[#71839c]">
                        {recording?.lokasi || "Lokasi tidak diteruskan"}
                      </span>
                    </div>
                    <span className="text-[9px] font-semibold text-[#52677e]">
                      {formatDate(recording?.tanggalRekaman ?? "")} ·{" "}
                      {formatClock(recording?.periodeMulai ?? "")}–{formatClock(recording?.periodeAkhir ?? "")}
                    </span>
                  </div>
                  <div className="relative bg-[#132330]">
                    {recording?.fileUrl ? (
                      <video
                        ref={videoRef}
                        src={recording.fileUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="aspect-video max-h-[480px] w-full bg-[#132330] object-contain"
                        onLoadedMetadata={(event) => {
                          setVideoReady(true);
                          setSourceDuration(event.currentTarget.duration);
                          setVideoError("");
                        }}
                        onError={() => {
                          setVideoReady(false);
                          setVideoError(
                            "Rekaman tidak dapat dimuat. Periksa akses sumber video dari Monitoring CCTV.",
                          );
                        }} />
                    ) : (
                      <div className="flex aspect-video items-center justify-center px-6 text-center text-xs text-white/60">
                        Sumber video tidak diteruskan dari Monitoring CCTV.
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                    <span className="text-[9px] text-[#71839c]">
                      {videoReady
                        ? `Durasi file: ${durationLabel(sourceDuration)}`
                        : "Pratinjau video rekaman"}
                    </span>
                    {videoError && (
                      <span role="alert" className="text-[10px] text-[#b42318]">
                        {videoError}
                      </span>
                    )}
                  </div>
                </section>
              </div>

              <aside className="space-y-3">
                <section className={`${CARD} p-4`}>
                  <h2 className="text-xs font-bold text-[#193652]">
                    Kasus &amp; Sumber Rekaman
                  </h2>
                  <p className="mt-1 text-[9px] text-[#8798aa]">
                    Data diteruskan dari pilihan pada Monitoring CCTV.
                  </p>
                  <dl className="mt-3 space-y-3">
                    <InfoRow label="Referensi kasus" value={recording?.nomorKasus} />
                    <InfoRow
                      label="ID kamera"
                      value={recording?.kodeKamera || recording?.cctvId} />
                    <InfoRow
                      label="Lokasi kampus"
                      value={recording?.lokasi || "Tidak diteruskan"} />
                    <InfoRow
                      label="Tanggal rekaman"
                      value={formatDate(recording?.tanggalRekaman ?? "")} />
                    <div>
                      <dt className="text-[9px] font-semibold text-[#52677e]">
                        Periode rekaman
                      </dt>
                      <dd className="mt-1 grid grid-cols-2 gap-2">
                        <span className="rounded-lg border border-[#e5edf2] bg-[#f8fafc] px-2.5 py-2 text-[9px] text-[#52677e]">
                          Mulai <strong className="ml-1">{formatClock(recording?.periodeMulai ?? "")}</strong>
                        </span>
                        <span className="rounded-lg border border-[#e5edf2] bg-[#f8fafc] px-2.5 py-2 text-[9px] text-[#52677e]">
                          Selesai <strong className="ml-1">{formatClock(recording?.periodeAkhir ?? "")}</strong>
                        </span>
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-3 flex gap-1.5 rounded-lg bg-[#eff6ff] px-2.5 py-2 text-[9px] leading-4 text-[#2563eb]">
                    <Icon name="info" className="mt-0.5 h-3 w-3 shrink-0" />
                    Rekaman terhubung ke kasus {recording?.nomorKasus}.
                  </p>
                </section>

                <section className="rounded-xl border border-[#a8d7d1] bg-gradient-to-b from-[#eef8f7] to-white p-4 shadow-[0_3px_12px_rgba(25,54,82,0.07)]">
                  <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[#107b73]">
                    Langkah 3–4 · Tinjau dan simpan
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#107b73] text-white">
                      <Icon name={saved ? "check" : "video"} className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 className="text-xs font-bold text-[#193652]">
                        {saved ? "Cuplikan Tersimpan" : "Tinjau Sebelum Menyimpan"}
                      </h2>
                      <p className="text-[9px] text-[#71839c]">
                        Pastikan seluruh informasi bukti sudah tepat.
                      </p>
                    </div>
                  </div>

                  <dl className="mt-3 divide-y divide-[#e5edf2]">
                    <SummaryRow label="Nomor kasus" value={recording?.nomorKasus} />
                    <SummaryRow
                      label="Sumber kamera"
                      value={recording?.kodeKamera || recording?.cctvId} />
                    <SummaryRow
                      label="Lokasi"
                      value={recording?.lokasi || "Tidak diteruskan"} />
                    <SummaryRow
                      label="Tanggal rekaman"
                      value={formatDate(recording?.tanggalRekaman ?? "")} />
                    <SummaryRow
                      label="Rentang cuplikan"
                      value={
                        rangeValid
                          ? `${formatClock(timestampMulai)}–${formatClock(timestampAkhir)}`
                          : "Belum ditentukan"
                      }/>
                    <SummaryRow
                      label="Durasi"
                      value={rangeValid ? durationLabel(clipSeconds) : "—"} />
                  </dl>

                  {clipUrl && (
                    <div className="mt-3 overflow-hidden rounded-lg border border-[#dce4ea] bg-[#132330]">
                      <video
                        src={clipUrl}
                        controls
                        playsInline
                        className="aspect-video w-full object-contain" />
                      <p className="bg-white px-2.5 py-2 text-[9px] text-[#71839c]">
                        Pratinjau cuplikan hasil pemrosesan · {formatBytes(clip?.size ?? 0)}
                      </p>
                    </div>
                  )}

                  {saved ? (
                    <p className="mt-3 rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-[10px] leading-4 text-[#15803d]">
                      Cuplikan tersimpan pada record {buktiId}. Bukti tersedia
                      pada daftar di bawah.
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSaveClip}
                      disabled={!clip || clip.size > MAX_CLIP_SIZE || isSaving || isGenerating}
                      className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#107b73] px-4 py-2.5 text-[11px] font-bold text-white transition hover:bg-[#0b6a63] disabled:cursor-not-allowed disabled:opacity-50" >
                      <Icon name="download" className="h-3.5 w-3.5" />
                      {isSaving
                        ? "Menyimpan Cuplikan..."
                        : clip
                          ? "Simpan Cuplikan"
                          : "Cuplikan Belum Siap"}
                    </button>
                  )}
                  {saveError && (
                    <p role="alert" className="mt-2 text-[10px] leading-4 text-[#b42318]">
                      {saveError}
                    </p>
                  )}
                  {clip && clip.size > MAX_CLIP_SIZE && (
                    <p className="mt-2 text-[10px] leading-4 text-[#b42318]">
                      Ukuran cuplikan melampaui batas endpoint 20 MiB.
                    </p>
                  )}
                </section>
              </aside>
          </div>
        )}

        {evidenceError && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[10px] text-[#b42318]"
          >
            {evidenceError}
            <button
              type="button"
              onClick={() => setRefreshEvidence((count) => count + 1)}
              className="ml-2 font-bold underline"
            >
              Coba lagi
            </button>
          </div>
        )}

        {savedEvidence.length > 0 && (
          <section className={`${CARD} mt-3 overflow-hidden`}>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e5edf2] px-5 py-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#193652] text-white">
                    <svg
                      className="h-5 w-5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M4 5.5h16v13H4z" />
                      <path d="M4 8.5h16" />
                      <path d="M9 12h6" />
                    </svg>
                  </span>
                  <div className="min-w-0">
                    {hasRecording && (
                      <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#107b73]">
                        Langkah 5 · Arsip Bukti
                      </p>
                    )}
                    <h2 className="mt-1 text-xl font-bold leading-tight text-[#193652]">
                      Bukti CCTV Tersimpan
                    </h2>
                    <p className="mt-1 text-sm text-[#71839c]">
                      Daftar cuplikan ilustratif yang telah ditautkan ke kasus.
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-[#eef8f7] px-3 py-1.5 text-[10px] font-bold text-[#107b73]">
                  {evidenceLoading ? "Memuat..." : `${savedEvidence.length} bukti`}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[790px] border-collapse text-left">
                  <thead>
                    <tr className="bg-[#f7f9fb] text-[8px] font-bold uppercase tracking-wide text-[#71839c]">
                      <th className="px-4 py-3">Referensi bukti</th>
                      <th className="px-3 py-3">Nomor kasus</th>
                      <th className="px-3 py-3">Sumber kamera</th>
                      <th className="px-3 py-3">Lokasi</th>
                      <th className="px-3 py-3">Rentang rekaman</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf1f4]">
                    {savedEvidence.map((item) => {
                      const location = [
                        item.cctv?.lokasi?.namaGedung,
                        item.cctv?.lokasi?.area, ]
                        .filter(Boolean)
                        .join(", ");
                      return (
                        <tr key={item.idBuktiCCTV} className="text-[9px] text-[#52677e]">
                          <td className="px-4 py-3 font-semibold text-[#193652]">
                            {item.idBuktiCCTV}
                          </td>
                          <td className="px-3 py-3">{item.laporan?.nomorKasus ?? "—"}</td>
                          <td className="px-3 py-3">
                            {item.cctv?.kodeKamera ?? item.cctv?.idCCTV ?? "—"}
                          </td>
                          <td className="px-3 py-3">{location || "—"}</td>
                          <td className="px-3 py-3">
                            {formatClock(item.timestampMulai)}–{formatClock(item.timestampAkhir)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {item.fileUrl ? (
                              <button
                                type="button"
                                onClick={() => setSelectedEvidence(item)}
                                className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 font-bold text-[#107b73] transition hover:bg-[#eef8f7]" >
                                <Icon name="play" className="h-3 w-3" />
                                Lihat Bukti
                              </button>
                            ) : (
                              <span className="text-[9px] text-[#8798aa]">
                                File belum tersimpan
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
          </section>
        )}
      </div>

      {selectedEvidence?.fileUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f2133]/80 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedEvidence(null);
          }} >
          <section
            aria-label={`Pemutar bukti ${selectedEvidence.idBuktiCCTV}`}
            aria-modal="true"
            role="dialog"
            className="w-full max-w-4xl overflow-hidden rounded-xl bg-white shadow-2xl" >
            <div className="flex items-center justify-between border-b border-[#e5edf2] px-4 py-3">
              <div>
                <h2 className="text-xs font-bold text-[#193652]">
                  Bukti CCTV {selectedEvidence.idBuktiCCTV}
                </h2>
                <p className="mt-0.5 text-[9px] text-[#71839c]">
                  {selectedEvidence.laporan.nomorKasus} ·{" "}
                  {selectedEvidence.cctv.kodeKamera}
                </p>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setSelectedEvidence(null)}
                className="rounded-lg border border-[#dce4ea] px-3 py-1.5 text-[10px] font-semibold text-[#52677e] hover:bg-[#f5f8fb]" >
                Tutup
              </button>
            </div>
            <video
              key={selectedEvidence.fileUrl}
              src={selectedEvidence.fileUrl}
              controls
              autoPlay
              playsInline
              className="max-h-[75vh] w-full bg-[#132330] object-contain"
            />
          </section>
        </div>
      )}
    </SatgasFrame>
  );
}

function InfoRow({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <dt className="text-[9px] font-semibold text-[#52677e]">{label}</dt>
      <dd className="mt-1 rounded-lg border border-[#e5edf2] bg-[#f8fafc] px-2.5 py-2 text-[9px] font-medium text-[#52677e]">
        {value || "—"}
      </dd>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2 text-[9px]">
      <dt className="text-[#71839c]">{label}</dt>
      <dd className="max-w-[65%] text-right font-semibold text-[#193652]">
        {value || "—"}
      </dd>
    </div>
  );
}