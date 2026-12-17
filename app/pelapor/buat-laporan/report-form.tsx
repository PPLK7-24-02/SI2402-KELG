"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import Select from "react-select";
import DatePicker, { registerLocale } from "react-datepicker";
import { id } from "date-fns/locale/id";

import "react-datepicker/dist/react-datepicker.css";

registerLocale("id", id);
type Category = { idKategori: string; nama: string };
type Location = { idLokasi: string; namaGedung: string; area: string };
type Attachment = { id: string; file: File; preview: string | null };
type InvolvedParty = { nama: string; peran: string };



type CampusTimePickerProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

/** Pemilih waktu kampus: jam di luar 05.30–20.00 dinonaktifkan, menit tetap bebas. */
function CampusTimePicker({ id, value, onChange, disabled = false }: CampusTimePickerProps) {
  const [open, setOpen] = useState(false);
  const [hourValue, minuteValue] = value ? value.split(":") : ["", ""];
  const hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"));
  const minutes = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, "0"));

  function allowedMinute(minute: string, hour = hourValue) {
    const minuteNumber = Number(minute);
    if (hour === "05") return minuteNumber >= 30;
    if (hour === "20") return minuteNumber === 0;
    return hour !== "";
  }

  function handleHourChange(hour: string) {
    if (!hour || Number(hour) < 5 || Number(hour) > 20) return;
    let minute = minuteValue || (hour === "05" ? "30" : "00");
    if (!allowedMinute(minute, hour)) minute = hour === "05" ? "30" : "00";
    onChange(`${hour}:${minute}`);
  }

  return (
    <div className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Pilih waktu kejadian"
        onClick={() => setOpen((current) => !current)}
        className="form-control flex w-full items-center justify-between text-left disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className={value ? "text-[#193652]" : "text-[#94a3b8]"}>
          {value || "Pilih waktu kejadian..."}
        </span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 text-[#64748b]" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      </button>

      {open && (
        <div role="dialog" aria-label="Pemilihan jam dan menit" className="absolute left-0 top-full z-[60] mt-2 w-full min-w-[250px] rounded-xl border border-[#dce5eb] bg-white p-4 shadow-xl">
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-[#526579]">
              Jam
              <select
                value={hourValue}
                onChange={(event) => handleHourChange(event.target.value)}
                className="form-control mt-1.5 w-full"
                aria-label="Pilih jam"
              >
                <option value="">Pilih jam</option>
                {hours.map((hour) => (
                  <option key={hour} value={hour} disabled={Number(hour) < 5 || Number(hour) > 20}>
                    {hour}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-[#526579]">
              Menit
              <select
                value={minuteValue}
                disabled={!hourValue}
                onChange={(event) => onChange(`${hourValue}:${event.target.value}`)}
                className="form-control mt-1.5 w-full disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
                aria-label="Pilih menit"
              >
                <option value="">Pilih menit</option>
                {minutes.map((minute) => (
                  <option key={minute} value={minute} disabled={!allowedMinute(minute)}>
                    {minute}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-red-600">
            Jam sebelum 05.30 dan setelah 20.00 tidak tersedia. Pada pukul 05 hanya menit 30–59, sedangkan pukul 20 hanya menit 00.
          </p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mt-3 w-full rounded-lg bg-[#107b73] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0c6d66]"
          >
            Selesai
          </button>
        </div>
      )}
    </div>
  );
}

type ReportFormProps = {
  categories: Category[];
  locations: Location[];
  reporterName: string;
  reporterType: string;
  preview?: boolean;
};

const MAX_FILES = 5;
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
  "audio/mp4",
  "audio/webm",
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

const ACCEPTED_FORMATS =
  "JPG, PNG, WEBP, PDF, DOC, DOCX, MP3, WAV, OGG, M4A, MP4, WEBM, MOV";

type SelectOption = {
  value: string;
  label: string;
};

const selectStyles = {
  control: (base: any, state: any) => ({
    ...base,
    minHeight: 42,
    borderRadius: 8,
    borderColor: state.isFocused ? "#0d8277" : "#dce5eb",
    boxShadow: state.isFocused
      ? "0 0 0 2px rgba(13,130,119,0.12)"
      : "none",
    "&:hover": {
      borderColor: "#0d8277",
    },
    fontSize: 12,
    cursor: "pointer",
  }),

  menu: (base: any) => ({
    ...base,
    borderRadius: 10,
    overflow: "hidden",
    zIndex: 50,
    fontSize: 12,
  }),

  menuPortal: (base: any) => ({
    ...base,
    zIndex: 9999,
  }),

  option: (base: any, state: any) => ({
    ...base,
    padding: "10px 12px",
    cursor: "pointer",
    backgroundColor: state.isSelected
      ? "#0d8277"
      : state.isFocused
        ? "#e7f5f2"
        : "white",
    color: state.isSelected ? "white" : "#193652",
  }),

  placeholder: (base: any) => ({
    ...base,
    color: "#94a3b8",
  }),

  singleValue: (base: any) => ({
    ...base,
    color: "#193652",
    fontWeight: 500,
  }),

  indicatorSeparator: () => ({
    display: "none",
  }),
};

// Mendapatkan tanggal sekarang berdasarkan WIB.
function getWibDateValue(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

// Mengubah YYYY-MM-DD menjadi Date lokal tanpa pergeseran tanggal.
function parseDateValue(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);

  const date = new Date(year, month - 1, day, 12, 0, 0);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

// Mengubah Date dari DatePicker menjadi YYYY-MM-DD.
function formatDateValue(date: Date | null): string {
  if (!date) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Mendapatkan hari berdasarkan tanggal, tanpa bergantung pada zona waktu browser.
function getDayOfWeek(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

// Validasi operasional kampus.
function getCampusDateTimeError(
  date: string,
  time: string,
  now = new Date()
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!date) {
    errors.tanggalKejadian = "Tanggal kejadian wajib diisi.";
    return errors;
  }

  const parsedDate = parseDateValue(date);

  if (!parsedDate) {
    errors.tanggalKejadian = "Format tanggal tidak valid.";
    return errors;
  }

  if (!time) {
    errors.waktuKejadian = "Waktu kejadian wajib diisi.";
    return errors;
  }

  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    errors.waktuKejadian = "Format waktu tidak valid.";
    return errors;
  }

  // 0 = Minggu, 1 = Senin, ..., 6 = Sabtu.
  // Pelaporan hanya diperbolehkan pada hari kerja Senin sampai Jumat.
  const day = getDayOfWeek(date);

  if (day === 0 || day === 6) {
    errors.tanggalKejadian =
      "Tanggal kejadian hanya dapat dipilih pada hari Senin sampai Jumat.";
  }

  // Batas operasional kampus.
  if (time < "05:30" || time > "20:00") {
    errors.waktuKejadian =
      "Waktu kejadian harus berada antara pukul 05.30–20.00 WIB.";
  }

  // Tanggal kejadian tidak boleh di masa depan.
  const today = getWibDateValue(now);

  if (date > today) {
    errors.tanggalKejadian =
      "Tanggal kejadian tidak boleh di masa depan.";
  }

  // Validasi waktu menggunakan zona waktu WIB.
  const timestamp = Date.parse(
    `${date}T${time}:00+07:00`
  );

  if (
    Number.isFinite(timestamp) &&
    timestamp > now.getTime()
  ) {
    errors.waktuKejadian =
      "Waktu kejadian tidak boleh di masa depan.";
  }

  return errors;
}

// Memastikan tanggal yang aktif hanya Senin-Jumat.
function isCampusWorkingDay(date: Date): boolean {
  const day = date.getDay();
  return day >= 1 && day <= 5;
}

function Icon({
  name,
  className = "h-4 w-4",
}: {
  name: string;
  className?: string;
}) {
  const paths: Record<string, ReactNode> = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v12h14V9M9 21v-7h6v7" /></>,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
    alert: <><path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4m0 4h.01" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    book: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8m-8 4h8" /></>,
    upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5m5-5v12" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></>,
    plus: <><path d="M12 5v14m-7-7h14" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    arrow: <><path d="m9 18 6-6-6-6" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    calendar: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" /></>,
    video: <><rect x="2" y="6" width="14" height="12" rx="2" /><path d="m16 10 6-3v10l-6-3" /></>,
    audio: <><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></>,
    eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  };

  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name] ?? paths.file}
    </svg>
  );
}

function FieldLabel({
  htmlFor,
  children,
  required = false,
}: {
  htmlFor: string;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold text-[#34495c]">
      {children}
      {required && <span className="ml-1 text-[#d15e58]">*</span>}
    </label>
  );
}

function CardHeading({
  step,
  title,
  subtitle,
  icon,
}: {
  step: string;
  title: string;
  subtitle: string;
  icon: string;
}) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e7f5f2] text-[#0d8277]">
        <Icon name={icon} className="h-[18px] w-[18px]" />
      </span>
      <div>
        <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#0d8277]">
          Langkah {step}
        </p>
        <h2 className="mt-0.5 text-base font-bold text-[#193652]">{title}</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}

function readImagePreview(file: File) {
  if (!file.type.startsWith("image/")) return Promise.resolve<string | null>(null);

  return new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

function formatBytes(bytes: number) {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

type JenisLampiran = "gambar" | "video" | "audio" | "pdf" | "dokumen";

function jenisLampiran(file: File): JenisLampiran {
  if (file.type.startsWith("image/")) return "gambar";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  if (file.type === "application/pdf") return "pdf";
  return "dokumen";
}

const IKON_LAMPIRAN: Record<JenisLampiran, string> = {
  gambar: "image",
  video: "video",
  audio: "audio",
  pdf: "file",
  dokumen: "file",
};

// PDF dibuka di tab baru; file tetap di browser, tidak diunggah ke server.
function bukaPdfDiTabBaru(file: File) {
  const url = URL.createObjectURL(file);
  window.open(url, "_blank", "noopener");
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function PratinjauLampiran({ item, onClose }: { item: Attachment; onClose: () => void }) {
  const jenis = jenisLampiran(item.file);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Video/audio diputar dari URL sementara milik browser, lalu dibersihkan saat popup ditutup.
  useEffect(() => {
    const media = videoRef.current ?? audioRef.current;
    if (!media) return;
    const objectUrl = URL.createObjectURL(item.file);
    media.src = objectUrl;
    return () => {
      media.removeAttribute("src");
      media.load();
      URL.revokeObjectURL(objectUrl);
    };
  }, [item.file]);

  useEffect(() => {
    const tutupDenganEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", tutupDenganEsc);
    return () => window.removeEventListener("keydown", tutupDenganEsc);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#10263a]/70 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Pratinjau ${item.file.name}`}
        className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-[#e3e9ee] px-4 py-3">
          <Icon name={IKON_LAMPIRAN[jenis]} className="h-4 w-4 shrink-0 text-[#0d8277]" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-semibold text-[#193652]">{item.file.name}</span>
            <span className="block text-[10px] text-[#8b98a4]">{formatBytes(item.file.size)}</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau"
            className="grid h-8 w-8 shrink-0 place-items-center rounded text-[#8997a4] hover:bg-[#f2f5f7] hover:text-[#193652]"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#f4f7f9] p-4">
          {jenis === "gambar" && item.preview && (
            // eslint-disable-next-line @next/next/no-img-element -- data URL lokal, tidak bisa dioptimasi next/image
            <img src={item.preview} alt={`Pratinjau ${item.file.name}`} className="max-h-[70vh] w-auto max-w-full rounded object-contain" />
          )}
          {jenis === "video" && (
            <video ref={videoRef} controls className="max-h-[70vh] w-full rounded bg-black" />
          )}
          {jenis === "audio" && (
            <div className="flex w-full flex-col items-center gap-4 py-8">
              <span className="grid h-16 w-16 place-items-center rounded-full bg-[#e7f5f2] text-[#0d8277]">
                <Icon name="audio" className="h-7 w-7" />
              </span>
              <audio ref={audioRef} controls className="w-full max-w-md" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

type RingkasanLaporan = {
  kategori: string;
  tanggal: string;
  waktu: string;
  lokasi: string;
  detailLokasi: string;
  kronologi: string;
  pihak: InvolvedParty[];
  jumlahLampiran: number;
};

const LABEL_PERAN: Record<string, string> = {
  KORBAN: "Korban",
  PELAKU: "Terlapor",
  SAKSI: "Saksi",
  LAINNYA: "Lainnya",
};

function formatJenisPengguna(nilai: string) {
  return nilai.charAt(0).toUpperCase() + nilai.slice(1).toLowerCase();
}

function BarisRingkasan({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 py-2 text-[11px]">
      <dt className="text-[#7a8896]">{label}</dt>
      <dd className="min-w-0 break-words font-medium text-[#193652]">{children}</dd>
    </div>
  );
}

// Popup konfirmasi sebelum laporan dikirim: ringkasan isi + pilihan identitas pengirim.
function KonfirmasiKirim({
  ringkasan,
  isAnonymous,
  onUbahAnonim,
  reporterName,
  reporterType,
  onBatal,
  onKirim,
}: {
  ringkasan: RingkasanLaporan;
  isAnonymous: boolean;
  onUbahAnonim: (anonim: boolean) => void;
  reporterName: string;
  reporterType: string;
  onBatal: () => void;
  onKirim: () => void;
}) {
  useEffect(() => {
    const tutupDenganEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") onBatal();
    };
    window.addEventListener("keydown", tutupDenganEsc);
    return () => window.removeEventListener("keydown", tutupDenganEsc);
  }, [onBatal]);

  const pilihanKelas = (aktif: boolean) =>
    `flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors ${aktif ? "border-[#0d8277] bg-[#eef8f6] ring-1 ring-[#0d8277]" : "border-[#e4eaf0] hover:bg-[#fafcfc]"
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#10263a]/60 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onBatal();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="judul-konfirmasi-laporan"
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-start gap-3 border-b border-[#e3e9ee] px-5 py-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#e7f5f2] text-[#0d8277]">
            <Icon name="check" className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="judul-konfirmasi-laporan" className="text-sm font-bold text-[#193652]">
              Periksa kembali laporan Anda
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Pastikan data sudah benar dan pilih bagaimana identitas Anda ditampilkan.
            </p>
          </div>
          <button
            type="button"
            onClick={onBatal}
            aria-label="Tutup konfirmasi"
            className="grid h-8 w-8 shrink-0 place-items-center rounded text-[#8997a4] hover:bg-[#f2f5f7] hover:text-[#193652]"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <dl className="divide-y divide-[#eef2f5] rounded-lg border border-[#e8edf1] px-3">
            <BarisRingkasan label="Kategori">{ringkasan.kategori}</BarisRingkasan>
            <BarisRingkasan label="Waktu kejadian">
              {ringkasan.tanggal} · {ringkasan.waktu}
            </BarisRingkasan>
            <BarisRingkasan label="Lokasi">
              {ringkasan.lokasi}
              <span className="block text-[10px] font-normal text-slate-500">{ringkasan.detailLokasi}</span>
            </BarisRingkasan>
            <BarisRingkasan label="Kronologi">
              <span className="line-clamp-4 font-normal">{ringkasan.kronologi}</span>
            </BarisRingkasan>
            <BarisRingkasan label="Pihak terlibat">
              {ringkasan.pihak.map((p, i) => (
                <span key={i} className="block">
                  {p.nama} <span className="font-normal text-slate-500">({LABEL_PERAN[p.peran] ?? p.peran})</span>
                </span>
              ))}
            </BarisRingkasan>
            <BarisRingkasan label="Bukti">
              {ringkasan.jumlahLampiran > 0 ? `${ringkasan.jumlahLampiran} file terlampir` : "Tidak ada lampiran"}
            </BarisRingkasan>
          </dl>

          <fieldset className="mt-4 space-y-2">
            <legend className="mb-2 text-xs font-bold text-[#193652]">Kirim laporan sebagai</legend>
            <label className={pilihanKelas(!isAnonymous)}>
              <input
                type="radio"
                name="konfirmasi-identitas"
                checked={!isAnonymous}
                onChange={() => onUbahAnonim(false)}
                className="mt-0.5 accent-[#0d8277]"
              />
              <span className="min-w-0">
                <span className="block text-[11px] font-semibold text-[#193652]">
                  {reporterName}{" "}
                  <span className="font-normal text-slate-500">({formatJenisPengguna(reporterType)})</span>
                </span>
                <span className="mt-0.5 block text-[10px] leading-4 text-slate-500">
                  Identitas Anda diketahui petugas untuk komunikasi penanganan.
                </span>
              </span>
            </label>
            <label className={pilihanKelas(isAnonymous)}>
              <input
                type="radio"
                name="konfirmasi-identitas"
                checked={isAnonymous}
                onChange={() => onUbahAnonim(true)}
                className="mt-0.5 accent-[#0d8277]"
              />
              <span className="min-w-0">
                <span className="block text-[11px] font-semibold text-[#193652]">Anonim</span>
                <span className="mt-0.5 block text-[10px] leading-4 text-slate-500">
                  Nama Anda tidak ditampilkan pada informasi laporan.
                </span>
              </span>
            </label>
          </fieldset>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[#e3e9ee] px-5 py-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onBatal}
            className="inline-flex h-10 items-center justify-center rounded-md border border-[#e4eaf0] px-4 text-xs font-semibold text-slate-600 hover:bg-[#f6f8f9]"
          >
            Periksa lagi
          </button>
          <button
            type="button"
            onClick={onKirim}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#0d8277] px-4 text-xs font-semibold text-white hover:bg-[#076b62]"
          >
            <Icon name="send" className="h-3.5 w-3.5" />
            {isAnonymous ? "Ya, kirim secara anonim" : "Ya, kirim laporan"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ReportForm({
  categories,
  locations,
  reporterName,
  reporterType,
  preview = false,
}: ReportFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [pratinjau, setPratinjau] = useState<Attachment | null>(null);
  const [parties, setParties] = useState<InvolvedParty[]>([{ nama: "", peran: "KORBAN" }]);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [caseId, setCaseId] = useState("");
  const [konfirmasi, setKonfirmasi] = useState<RingkasanLaporan | null>(null);
  const [tanggalKejadian, setTanggalKejadian] = useState("");
  const [waktuKejadian, setWaktuKejadian] = useState("");

  const [selectedCategory, setSelectedCategory] =
    useState<SelectOption | null>(null);

  const [selectedLocation, setSelectedLocation] =
    useState<SelectOption | null>(null);
  const sudahDikonfirmasi = useRef(false);
  const [now, setNow] = useState(() => new Date());
  const today = getWibDateValue(now);
  const todayDate = parseDateValue(today);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(intervalId);
  }, []);

  // Sebelum handleSubmit dijalankan, tampilkan popup konfirmasi lebih dulu.

  function mintaKonfirmasi(event: FormEvent<HTMLFormElement>) {
    // Submit kedua terjadi setelah pengguna menyetujui ringkasan.
    if (sudahDikonfirmasi.current) {
      sudahDikonfirmasi.current = false;
      void handleSubmit(event);
      return;
    }

    event.preventDefault();
    setError("");

    const form = event.currentTarget;
    const formData = new FormData(form);

    // State React menjadi sumber data utama untuk DatePicker dan React Select.
    const date = tanggalKejadian;
    const time = waktuKejadian;

    const validationErrors = getCampusDateTimeError(date, time);

    if (!selectedCategory || !selectedLocation) {
      setFieldErrors({
        ...validationErrors,
        ...(!selectedCategory
          ? { kategoriId: "Silakan pilih kategori kasus." }
          : {}),
        ...(!selectedLocation
          ? { lokasiId: "Silakan pilih lokasi kampus." }
          : {}),
      });
      return;
    }

    if (!selectedLocation) {
      validationErrors.lokasiId = "Silakan pilih lokasi kampus.";
    }

    const pihak = parties
      .filter((party) => party.nama.trim())
      .map((party) => ({
        ...party,
        nama: party.nama.trim(),
      }));

    if (pihak.length === 0) {
      validationErrors.pihakTerlibat =
        "Tambahkan setidaknya satu pihak yang terlibat.";
    }

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    // Jalankan validasi bawaan browser untuk kolom required lainnya.
    if (!form.reportValidity()) return;

    setFieldErrors({});

    setKonfirmasi({
      kategori: selectedCategory.label,
      tanggal: new Intl.DateTimeFormat("id-ID", {
        dateStyle: "long",
        timeZone: "Asia/Jakarta",
      }).format(new Date(`${date}T00:00:00+07:00`)),
      waktu: time,
      lokasi: selectedLocation.label,
      detailLokasi: String(formData.get("detailLokasi") ?? ""),
      kronologi: String(formData.get("kronologi") ?? ""),
      pihak,
      jumlahLampiran: attachments.length,
    });
  }

  function kirimSetelahKonfirmasi() {
    setKonfirmasi(null);
    sudahDikonfirmasi.current = true;
    formRef.current?.requestSubmit();
  }
  async function addFiles(fileList: FileList | File[]) {
    const selected = Array.from(fileList);
    const remaining = MAX_FILES - attachments.length;
    const nextFiles = selected.slice(0, remaining);
    const rejected: string[] = [];

    if (selected.length > remaining) {
      rejected.push(`Maksimal ${MAX_FILES} lampiran.`);
    }

    const valid = nextFiles.filter((file) => {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        rejected.push(`${file.name}: tipe file tidak didukung.`);
        return false;
      }
      if (!file.size || file.size > MAX_FILE_SIZE) {
        rejected.push(`${file.name}: ukuran maksimal 20 MB.`);
        return false;
      }
      return true;
    });

    if (rejected.length) setError(rejected.join(" "));
    else setError("");

    const additions = await Promise.all(
      valid.map(async (file) => ({
        id: window.crypto.randomUUID(),
        file,
        preview: await readImagePreview(file),
      }))
    );
    setAttachments((current) => [...current, ...additions]);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.currentTarget.files) void addFiles(event.currentTarget.files);
    event.currentTarget.value = "";
  }

  function removeAttachment(id: string) {
    setAttachments((current) => current.filter((item) => item.id !== id));
    setPratinjau((current) => (current?.id === id ? null : current));
  }

  function lihatLampiran(item: Attachment) {
    const jenis = jenisLampiran(item.file);
    if (jenis === "pdf") bukaPdfDiTabBaru(item.file);
    else if (jenis !== "dokumen") setPratinjau(item);
  }

  function updateParty(index: number, field: keyof InvolvedParty, value: string) {
    setParties((current) =>
      current.map((party, partyIndex) =>
        partyIndex === index ? { ...party, [field]: value } : party
      )
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setFieldErrors({});

    const form = event.currentTarget;
    const formData = new FormData(form);

    // Validasi ulang saat pengiriman, bukan hanya saat membuka konfirmasi.
    // Ini mencegah data diubah atau dikirim melewati aturan jam kampus.
    const date = tanggalKejadian;
    const time = waktuKejadian;
    const validationErrors = getCampusDateTimeError(date, time);
    
    if (!selectedCategory || !selectedLocation) {
      setFieldErrors({
        ...validationErrors,
        ...(!selectedCategory
          ? { kategoriId: "Silakan pilih kategori kasus." }
          : {}),
        ...(!selectedLocation
          ? { lokasiId: "Silakan pilih lokasi kampus." }
          : {}),
      });
      return;
    }

    if (!selectedLocation) {
      validationErrors.lokasiId = "Silakan pilih lokasi kampus.";
    }

    const normalizedParties = parties
      .filter((party) => party.nama.trim())
      .map((party) => ({ ...party, nama: party.nama.trim() }));

    if (!normalizedParties.length) {
      validationErrors.pihakTerlibat =
        "Tambahkan setidaknya satu pihak yang terlibat.";
    }

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    if (!form.reportValidity()) return;

    const payload = formData;
    payload.set("tanggalKejadian", date);
    payload.set("waktuKejadian", time);

    payload.set(
      "kategoriId",
      selectedCategory!.value
    );

    payload.set(
      "lokasiId",
      selectedLocation!.value
    );

    payload.delete("tanggalKejadian");

    // Simpan waktu kejadian berdasarkan WIB.
    payload.set(
      "waktuKejadian",
      new Date(
        `${date}T${time}:00+07:00`
      ).toISOString()
    );
    payload.set("isAnonim", String(isAnonymous));
    payload.set("pihakTerlibat", JSON.stringify(normalizedParties));
    attachments.forEach(({ file }) => payload.append("lampiran", file));

    setSubmitting(true);
    try {
      const response = await fetch("/api/laporan", { method: "POST", body: payload });
      const result = await response.json();

      if (!response.ok) {
        if (Array.isArray(result.errors)) {
          setFieldErrors(
            Object.fromEntries(
              result.errors.map((item: { field: string; message: string }) => [
                item.field,
                item.message,
              ])
            )
          );
        }
        setError(result.message ?? "Laporan belum berhasil dikirim.");
        return;
      }

      setCaseId(result.data.caseId);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  function startAnotherReport() {
    formRef.current?.reset();
    setCaseId("");
    setAttachments([]);
    setParties([{ nama: "", peran: "KORBAN" }]);
    setIsAnonymous(false);
    setTanggalKejadian("");
    setWaktuKejadian("");
    setSelectedCategory(null);
    setSelectedLocation(null);
    setKonfirmasi(null);
    sudahDikonfirmasi.current = false;
    setError("");
    setFieldErrors({});
    router.refresh();
  }

  return (
    <form ref={formRef} onSubmit={mintaKonfirmasi} className="mx-auto flex min-h-[calc(100vh-60px)] w-full max-w-[1500px] flex-col px-4 pb-40 sm:px-6 lg:px-8 lg:pb-8">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 pt-5 sm:pt-6">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#0d8277]">Pelaporan Kasus</p>
          <h2 className="mt-1 text-[22px] font-bold leading-tight text-[#193652]">Buat Laporan</h2>
          <p className="mt-1.5 text-xs text-slate-500">Gunakan formulir ini untuk menyampaikan kejadian kepada Satgas PPKS secara aman dan terarah.</p>
        </div>
        <Link href="/pelapor" className="mb-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0d8277] hover:text-[#075e57]">
          <span className="rotate-180"><Icon name="arrow" className="h-3.5 w-3.5" /></span>
          Kembali ke Dashboard
        </Link>
      </div>

      {preview && (
        <div className="mb-4 rounded-md border border-[#c9ded9] bg-[#f3f9f7] px-4 py-2.5 text-[10px] leading-4 text-[#58756d]">
          Mode pratinjau: data dan pengiriman dipakai untuk melihat tampilan UI. Login atau database tidak diperlukan.
        </div>
      )}

      {caseId ? (
        <section className="my-6 rounded-xl border border-[#b8e3d8] bg-white p-6 shadow-[0_2px_8px_rgba(25,54,82,0.04)] sm:p-9" role="status">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[#e3f5ef] text-[#0d8277]"><Icon name="check" className="h-6 w-6" /></span>
          <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#0d8277]">Laporan Terkirim</p>
          <h2 className="mt-1 text-2xl font-bold text-[#193652]">Terima kasih telah melapor.</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">Laporanmu sudah diterima oleh Satgas PPKS. Simpan Case ID berikut untuk referensi.</p>
          <div className="mt-6 inline-flex min-h-12 items-center rounded-md border border-[#e4eaf0] bg-[#f7fafb] px-4 font-mono text-sm font-semibold text-[#193652]">{caseId}</div>
          <div className="mt-7">
            <button type="button" onClick={startAnotherReport} className="inline-flex h-10 items-center gap-2 rounded-md bg-[#0d8277] px-4 text-xs font-semibold text-white hover:bg-[#076b62]">
              Buat laporan lain <Icon name="arrow" className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      ) : (
        <>
          <div className="mb-4 flex gap-2.5 rounded-lg border border-[#cfe0fb] bg-[#f2f7ff] px-3.5 py-3 text-[#39597a] sm:px-4">
            <span className="mt-0.5 text-[#3977c4]"><Icon name="shield" className="h-4 w-4" /></span>
            <div>
              <p className="text-[11px] font-semibold">Anda menggunakan akun terverifikasi</p>
              <p className="mt-0.5 text-[10px] leading-4 text-[#6e8198]">Setelah laporan dikirim, Anda dapat memilih untuk menyamarkan identitas dari tampilan laporan.</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-md border border-[#f1c8c3] bg-[#fff4f2] px-4 py-3 text-xs leading-5 text-[#a8433d]" role="alert">
              {error}
            </div>
          )}

          <div className="grid flex-1 items-start gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.86fr)] lg:pb-24">
            <section className="rounded-xl border border-[#e4eaf0] bg-white p-4 shadow-[0_2px_8px_rgba(25,54,82,0.04)] sm:p-5">
              <CardHeading step="1" title="Informasi Kejadian" subtitle="Lengkapi informasi utama mengenai kejadian yang ingin dilaporkan." icon="file" />

              <div className="space-y-4">
                <div>

                  <div>
                    <FieldLabel htmlFor="kategoriId" required>
                      Kategori kasus
                    </FieldLabel>

                    <Select
                      inputId="kategoriId"
                      name="kategoriId"
                      options={categories.map((category) => ({
                        value: category.idKategori,
                        label: category.nama,
                      }))}
                      value={selectedCategory}
                      onChange={(option) => {
                        setSelectedCategory(option);
                        setFieldErrors((current) => {
                          const next = { ...current };
                          delete next.kategoriId;
                          return next;
                        });
                      }}
                      placeholder="Cari atau pilih kategori kasus..."
                      noOptionsMessage={() => "Kategori tidak ditemukan"}
                      loadingMessage={() => "Memuat kategori..."}
                      isSearchable
                      isClearable
                      styles={selectStyles}
                      menuPortalTarget={
                        typeof document !== "undefined"
                          ? document.body
                          : undefined
                      }
                      menuPosition="fixed"
                    />

                    {categories.length === 0 && (
                      <p className="mt-1 text-[10px] text-[#b05c50]">
                        Kategori belum tersedia. Hubungi administrator.
                      </p>
                    )}

                    {fieldErrors.kategoriId && (
                      <p className="field-error">
                        {fieldErrors.kategoriId}
                      </p>
                    )}
                  </div>

                </div>

                <div>
                  <FieldLabel htmlFor="kronologi" required>Kronologi kejadian</FieldLabel>
                  <textarea id="kronologi" name="kronologi" required maxLength={20000} rows={5} placeholder="Ceritakan kejadian secara runtut, jelas, dan hanya sertakan informasi yang relevan..." className="form-control min-h-[132px] resize-y leading-5" />
                  <p className="mt-1 text-right text-[10px] text-[#8a98a6]">Maksimal 20.000 karakter</p>
                  {fieldErrors.kronologi && <p className="field-error">{fieldErrors.kronologi}</p>}
                </div>


                <div className="grid gap-3 sm:grid-cols-2">

                  {/* TANGGAL KEJADIAN */}

                  <div>
                    <FieldLabel htmlFor="tanggalKejadian" required>
                      Tanggal kejadian
                    </FieldLabel>

                    <div className="relative">
                      <DatePicker
                        id="tanggalKejadian"
                        selected={parseDateValue(tanggalKejadian)}
                        onChange={(date: Date | null) => {
                          const value = formatDateValue(date);

                          setTanggalKejadian(value);

                          // Reset waktu jika tanggal berubah.
                          setWaktuKejadian("");

                          setFieldErrors((current) => {
                            const next = { ...current };
                            delete next.tanggalKejadian;
                            delete next.waktuKejadian;
                            return next;
                          });
                        }}
                        locale="id"
                        dateFormat="EEEE, dd MMMM yyyy"
                        placeholderText="Pilih tanggal kejadian"
                        filterDate={isCampusWorkingDay}
                        maxDate={todayDate ?? undefined}
                        showMonthDropdown
                        showYearDropdown
                        dropdownMode="select"
                        showPopperArrow={false}
                        autoComplete="off"
                        required
                        wrapperClassName="w-full"
                        className="form-control w-full pr-10"
                        calendarClassName="campus-datepicker"
                        popperClassName="campus-datepicker-popper"
                        popperPlacement="bottom-start"
                      />
                      <input
                        type="hidden"
                        name="tanggalKejadian"
                        value={tanggalKejadian}
                      />

                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#0d8277]">
                        <Icon name="calendar" className="h-4 w-4" />
                      </span>
                    </div>

                    <p className="mt-1.5 text-[10px] text-[#8492a0]">
                      Hari operasional: Senin–Jumat. Sabtu dan Minggu tidak tersedia.
                    </p>

                    {fieldErrors.tanggalKejadian && (
                      <p className="field-error">
                        {fieldErrors.tanggalKejadian}
                      </p>
                    )}
                  </div>

                  {/* WAKTU KEJADIAN */}
                  <div>
                    <FieldLabel htmlFor="waktuKejadian" required>
                      Waktu kejadian
                    </FieldLabel>

                    <input type="hidden" name="waktuKejadian" value={waktuKejadian} />
                    <CampusTimePicker
                      id="waktuKejadian"
                      value={waktuKejadian}
                      onChange={(value) => {
                        setWaktuKejadian(value);
                        setFieldErrors((current) => {
                          const next = { ...current };
                          delete next.waktuKejadian;
                          return next;
                        });
                      }}
                    />

                    <p className="mt-1.5 text-[11px] text-red-600">
                      Waktu kejadian hanya dapat dipilih pada pukul 05.30–20.00 WIB. Jam di luar rentang tersebut dinonaktifkan.
                    </p>

                    {fieldErrors.waktuKejadian && (
                      <p className="field-error">
                        {fieldErrors.waktuKejadian}
                      </p>
                    )}
                  </div>

                </div>



                <div>
                  <FieldLabel htmlFor="lokasiId" required>
                    Area kampus
                  </FieldLabel>

                  <Select
                    inputId="lokasiId"
                    name="lokasiId"
                    options={locations.map((location) => ({
                      value: location.idLokasi,
                      label: `${location.namaGedung} · ${location.area}`,
                    }))}
                    value={selectedLocation}
                    onChange={(option) => {
                      setSelectedLocation(option);

                      setFieldErrors((current) => {
                        const next = { ...current };
                        delete next.lokasiId;
                        return next;
                      });
                    }}
                    placeholder="Cari gedung atau area kampus..."
                    noOptionsMessage={() => "Lokasi tidak ditemukan"}
                    isSearchable
                    isClearable
                    styles={selectStyles}
                    menuPortalTarget={
                      typeof document !== "undefined"
                        ? document.body
                        : undefined
                    }
                    menuPosition="fixed"
                  />

                  {locations.length === 0 && (
                    <p className="mt-1 text-[10px] text-[#b05c50]">
                      Lokasi belum tersedia. Hubungi administrator.
                    </p>
                  )}

                  {fieldErrors.lokasiId && (
                    <p className="field-error">
                      {fieldErrors.lokasiId}
                    </p>
                  )}
                </div>

                <div>
                  <FieldLabel htmlFor="detailLokasi" required>Detail lokasi kejadian</FieldLabel>
                  <input id="detailLokasi" name="detailLokasi" required maxLength={5000} placeholder="Contoh: ruang kelas, koridor lantai 2, atau titik lokasi lainnya" className="form-control" />
                  {fieldErrors.detailLokasi && <p className="field-error">{fieldErrors.detailLokasi}</p>}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <FieldLabel htmlFor="party-0-nama" required>Pihak yang terlibat</FieldLabel>
                    <button type="button" onClick={() => setParties((current) => [...current, { nama: "", peran: "SAKSI" }])} disabled={parties.length >= 20} className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-[#dce7e9] px-2.5 text-[10px] font-semibold text-[#0d8277] hover:bg-[#f1f8f6] disabled:opacity-40">
                      <Icon name="plus" className="h-3 w-3" /> Tambah pihak
                    </button>
                  </div>
                  <p className="mb-2 text-[10px] text-slate-500">Isi pihak yang relevan. Nama dapat disamarkan pada laporan anonim.</p>
                  <div className="space-y-2">
                    {parties.map((party, index) => (
                      <div key={index} className="grid min-w-0 grid-cols-[minmax(0,1fr)_32px] gap-2 sm:grid-cols-[minmax(0,1fr)_112px_32px]">
                        <input id={`party-${index}-nama`} value={party.nama} onChange={(event) => updateParty(index, "nama", event.target.value)} maxLength={150} placeholder="Nama atau keterangan pihak" className="form-control col-span-2 min-w-0 sm:col-span-1" aria-label={`Nama pihak ${index + 1}`} />
                        <select value={party.peran} onChange={(event) => updateParty(index, "peran", event.target.value)} className="form-control min-w-0 px-2" aria-label={`Peran pihak ${index + 1}`}>
                          <option value="KORBAN">Korban</option>
                          <option value="PELAKU">Terlapor</option>
                          <option value="SAKSI">Saksi</option>
                          <option value="LAINNYA">Lainnya</option>
                        </select>
                        <button type="button" title="Hapus pihak" onClick={() => setParties((current) => current.filter((_, partyIndex) => partyIndex !== index))} disabled={parties.length === 1} className="grid h-10 w-8 place-items-center rounded-md text-[#8997a4] hover:bg-[#fff1ef] hover:text-[#bb5b50] disabled:opacity-30">
                          <Icon name="close" className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                  {fieldErrors.pihakTerlibat && <p className="field-error">{fieldErrors.pihakTerlibat}</p>}
                </div>

                <div>
                  <FieldLabel htmlFor="keteranganTambahan">Keterangan tambahan</FieldLabel>
                  <textarea id="keteranganTambahan" name="keteranganTambahan" maxLength={10000} rows={3} placeholder="Informasi lain yang dapat membantu penanganan laporan (opsional)" className="form-control resize-y leading-5" />
                </div>
              </div>
            </section>

            <div className="space-y-4">
              <section className="rounded-xl border border-[#e4eaf0] bg-white p-4 shadow-[0_2px_8px_rgba(25,54,82,0.04)] sm:p-5">
                <CardHeading step="2" title="Bukti Pendukung" subtitle="Lampirkan bukti yang relevan bila tersedia." icon="upload" />
                <input ref={fileInputRef} type="file" multiple accept={ACCEPTED_TYPES.join(",")} onChange={handleFileChange} className="sr-only" aria-label="Pilih file bukti" />
                <button type="button" onClick={() => fileInputRef.current?.click()} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); void addFiles(event.dataTransfer.files); }} className={`flex min-h-[134px] w-full flex-col items-center justify-center rounded-lg border border-dashed px-4 py-5 text-center transition-colors ${dragging ? "border-[#0d8277] bg-[#edf8f5]" : "border-[#cfdbe4] bg-[#fbfcfd] hover:border-[#75b9ad] hover:bg-[#f8fcfb]"}`}>
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#e7f5f2] text-[#0d8277]"><Icon name="upload" className="h-[18px] w-[18px]" /></span>
                  <span className="mt-2.5 text-[11px] font-semibold text-[#193652]">Pilih file atau seret bukti ke sini</span>
                  <span className="mt-1 text-[9px] leading-4 text-[#8492a0]">{ACCEPTED_FORMATS}<br />Maks. 5 file, 20 MB per file</span>
                </button>
                <p className="mt-3 rounded-md bg-[#f4f7f9] px-3 py-2 text-[9px] leading-4 text-[#82909d]">Lampiran hanya dapat diakses oleh pelapor dan petugas Satgas PPKS yang berwenang.</p>

                {attachments.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {attachments.map((item) => {
                      const jenis = jenisLampiran(item.file);
                      const bisaDilihat = jenis !== "dokumen";
                      return (
                        <li key={item.id} className="flex min-w-0 items-center gap-2.5 rounded-md border border-[#e3e9ee] p-2">
                          <button
                            type="button"
                            disabled={!bisaDilihat}
                            onClick={() => lihatLampiran(item)}
                            title={bisaDilihat ? `Lihat ${item.file.name}` : "Pratinjau tidak tersedia untuk dokumen Word"}
                            className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded bg-[#eff4f6] text-[#5b788b] transition enabled:hover:ring-2 enabled:hover:ring-[#0d8277]/40 disabled:cursor-default"
                          >
                            {item.preview ? (
                              // eslint-disable-next-line @next/next/no-img-element -- data URL lokal, tidak bisa dioptimasi next/image
                              <img src={item.preview} alt={`Pratinjau ${item.file.name}`} className="h-10 w-10 object-cover" />
                            ) : (
                              <Icon name={IKON_LAMPIRAN[jenis]} />
                            )}
                          </button>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[10px] font-semibold text-[#193652]">{item.file.name}</span>
                            <span className="mt-0.5 block text-[9px] text-[#8b98a4]">
                              {formatBytes(item.file.size)}
                              {!bisaDilihat && " · pratinjau tidak tersedia"}
                            </span>
                          </span>
                          {bisaDilihat && (
                            <button
                              type="button"
                              onClick={() => lihatLampiran(item)}
                              className="inline-flex h-8 shrink-0 items-center gap-1 rounded px-2 text-[10px] font-semibold text-[#0d8277] hover:bg-[#e7f5f2]"
                            >
                              <Icon name="eye" className="h-3.5 w-3.5" />
                              {jenis === "pdf" ? "Buka" : "Lihat"}
                            </button>
                          )}
                          <button type="button" title={`Hapus ${item.file.name}`} onClick={() => removeAttachment(item.id)} className="grid h-8 w-8 shrink-0 place-items-center rounded text-[#8997a4] hover:bg-[#fff1ef] hover:text-[#bb5b50]">
                            <Icon name="close" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="rounded-xl border border-[#e4eaf0] bg-white p-4 shadow-[0_2px_8px_rgba(25,54,82,0.04)] sm:p-5">
                <CardHeading step="3" title="Identitas Pelapor" subtitle="Pilih visibilitas identitas pada laporan." icon="user" />
                <fieldset className="space-y-2">
                  <legend className="sr-only">Pengaturan identitas</legend>
                  <label className={`flex cursor-pointer gap-3 rounded-md border p-3 transition-colors ${!isAnonymous ? "border-[#9ed2c9] bg-[#eef8f6]" : "border-[#e4eaf0] hover:bg-[#fafcfc]"}`}>
                    <input type="radio" name="privasi" checked={!isAnonymous} onChange={() => setIsAnonymous(false)} className="mt-0.5 accent-[#0d8277]" />
                    <span><span className="block text-[10px] font-semibold text-[#193652]">Tampilkan identitas</span><span className="mt-1 block text-[9px] leading-4 text-slate-500">Identitas akan diketahui untuk komunikasi penanganan.</span></span>
                  </label>
                  <label className={`flex cursor-pointer gap-3 rounded-md border p-3 transition-colors ${isAnonymous ? "border-[#9ed2c9] bg-[#eef8f6]" : "border-[#e4eaf0] hover:bg-[#fafcfc]"}`}>
                    <input type="radio" name="privasi" checked={isAnonymous} onChange={() => setIsAnonymous(true)} className="mt-0.5 accent-[#0d8277]" />
                    <span><span className="block text-[10px] font-semibold text-[#193652]">Laporkan secara anonim</span><span className="mt-1 block text-[9px] leading-4 text-slate-500">Identitas tidak ditampilkan pada informasi laporan.</span></span>
                  </label>
                </fieldset>
                <div className="mt-3 flex gap-2 rounded-md bg-[#f7f9fa] p-3">
                  <span className="mt-0.5 text-[#0d8277]"><Icon name="shield" className="h-3.5 w-3.5" /></span>
                  <p className="text-[9px] leading-4 text-[#758493]"><span className="font-semibold text-[#53697d]">Privasi informasi terjaga</span><br />{isAnonymous ? "Identitas akun tetap terlindungi dari tampilan laporan." : "Informasi identitas hanya digunakan untuk keperluan penanganan."}</p>
                </div>
              </section>
            </div>
          </div>

          <footer className="mt-4 rounded-xl border border-[#e4eaf0] bg-white px-4 py-3 shadow-[0_2px_8px_rgba(25,54,82,0.04)] sm:px-6">
            <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-3">
              <p className="hidden items-center gap-2 text-[10px] leading-4 text-slate-500 sm:flex">
                <Icon name="shield" className="h-4 w-4 shrink-0 text-[#0d8277]" />
                Periksa kembali informasi sebelum mengirim. Data laporan bersifat rahasia.
              </p>
              <div className="ml-auto flex w-full gap-2 sm:w-auto">
                <Link href="/" className="inline-flex h-10 flex-1 items-center justify-center rounded-md border border-[#e4eaf0] px-4 text-xs font-semibold text-slate-500 hover:bg-[#f6f8f9] sm:flex-none">Batalkan</Link>
                <button type="submit" disabled={preview || submitting || !categories.length || !locations.length} className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-[#0d8277] px-4 text-xs font-semibold text-white hover:bg-[#076b62] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none">
                  <Icon name="send" className="h-3.5 w-3.5" /> {preview ? "Mode Pratinjau" : submitting ? "Mengirim..." : "Kirim Laporan"}
                </button>
              </div>
            </div>
          </footer>
        </>
      )}
      {pratinjau && <PratinjauLampiran item={pratinjau} onClose={() => setPratinjau(null)} />}
      {konfirmasi && (
        <KonfirmasiKirim
          ringkasan={konfirmasi}
          isAnonymous={isAnonymous}
          onUbahAnonim={setIsAnonymous}
          reporterName={reporterName}
          reporterType={reporterType}
          onBatal={() => setKonfirmasi(null)}
          onKirim={kirimSetelahKonfirmasi}
        />
      )}
    </form>
  );
}