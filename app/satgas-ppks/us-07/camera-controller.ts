import { CAPTURE_MAX_BYTES, CAPTURE_MAX_MS, cameraConstraints, captureMime, preferredRecorderMime, type SavedCapture } from "./capture-policy";

export type CapturePackage = { token: string; durationMs: number; blob: Blob };
export type CameraSnapshot = {
  phase: "off" | "opening" | "ready" | "starting" | "recording" | "stopping" | "uploading" | "pending" | "saved" | "error";
  stream: MediaStream | null; devices: { deviceId: string; label: string }[]; choice: string; message: string; saved: SavedCapture | null;
};
export const emptyCamera: CameraSnapshot = { phase: "off", stream: null, devices: [], choice: "user", message: "", saved: null };
type Dependencies = {
  secure: boolean;
  media: Pick<MediaDevices, "getUserMedia" | "enumerateDevices"> | undefined;
  makeRecorder: (stream: MediaStream, mime: string) => MediaRecorder;
  supports: (mime: string) => boolean;
  uuid: () => string; now: () => number;
  later: (callback: () => void, ms: number) => () => void;
  begin: (key: string) => Promise<string>;
  save: (value: CapturePackage) => Promise<SavedCapture>;
  change: (state: CameraSnapshot) => void;
};
const release = (stream: MediaStream | null) => stream?.getTracks().forEach((track) => track.stop());
function deviceMessage(error: unknown) {
  const name = error && typeof error === "object" && "name" in error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "Izin kamera ditolak. Izinkan akses video untuk situs ini, lalu coba lagi.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "Kamera yang dipilih tidak tersedia. Pilih sumber lain atau hubungkan webcam terlebih dahulu.";
  if (name === "NotReadableError") return "Kamera sedang dipakai aplikasi lain atau belum siap. Tutup aplikasi tersebut dan coba lagi.";
  return "Kamera belum dapat diaktifkan. Periksa perangkat, izin browser, dan HTTPS.";
}

export class CameraController {
  private state = { ...emptyCamera };
  private alive = true;
  private cameraRequest = 0;
  private recordingVersion = 0;
  private recorder: MediaRecorder | null = null;
  private started = 0;
  private stoppedElapsed: number | null = null;
  private cancelTimer: (() => void) | null = null;
  private pending: CapturePackage | null = null;
  constructor(private readonly deps: Dependencies) {}
  get snapshot() { return this.state; }
  get hasUnsaved() { return ["starting", "recording", "stopping", "uploading", "pending"].includes(this.state.phase); }
  private emit(patch: Partial<CameraSnapshot>) { if (this.alive) { this.state = { ...this.state, ...patch }; this.deps.change(this.state); } }
  choose(choice: string) {
    if (!this.alive || this.hasUnsaved) return;
    if (this.state.stream) void this.activate(choice);
    else this.emit({ choice });
  }
  async activate(choice = this.state.choice) {
    if (!this.alive || this.hasUnsaved) return;
    if (!this.deps.secure || !this.deps.media?.getUserMedia) { this.emit({ phase: "error", message: "Kamera memerlukan HTTPS tepercaya di HP. HTTP localhost hanya berlaku pada laptop yang menjalankan server." }); return; }
    const version = ++this.cameraRequest;
    release(this.state.stream); this.emit({ phase: "opening", stream: null, choice, message: "Meminta izin video saja, tanpa mikrofon…" });
    try {
      const stream = await this.deps.media.getUserMedia(cameraConstraints(choice));
      if (!this.alive || version !== this.cameraRequest) { release(stream); return; }
      if (stream.getAudioTracks().length) { release(stream); throw new Error("Audio must not be requested"); }
      this.emit({ phase: "ready", stream, message: "Pratinjau live hanya terlihat di perangkat ini. Belum ada rekaman yang dikirim ke server." });
      stream.getVideoTracks().forEach((track) => { track.onended = () => { if (this.state.stream === stream) this.turnOff(); }; });
      try {
        const devices = await this.deps.media.enumerateDevices();
        if (this.alive && version === this.cameraRequest) this.emit({ devices: devices.filter((d) => d.kind === "videoinput").map((d, index) => ({ deviceId: d.deviceId, label: d.label || `Kamera ${index + 1}` })) });
      } catch { /* Camera capture still works when device enumeration is restricted. */ }
    } catch (error) { if (this.alive && version === this.cameraRequest) this.emit({ phase: "error", stream: null, message: deviceMessage(error) }); }
  }
  async start() {
    const stream = this.state.stream;
    if (!this.alive || !stream?.active || this.hasUnsaved) return;
    const version = ++this.recordingVersion;
    this.emit({ phase: "starting", saved: null, message: "Menyiapkan waktu rekaman dari server…" });
    try {
      const mime = preferredRecorderMime(this.deps.supports);
      if (!mime) throw new Error("Recording format unavailable");
      const token = await this.deps.begin(this.deps.uuid());
      if (!this.alive || version !== this.recordingVersion || this.state.stream !== stream || !stream.active) return;
      const recorder = this.deps.makeRecorder(stream, mime);
      const chunks: Blob[] = []; let size = 0, invalid = false;
      this.recorder = recorder; this.stoppedElapsed = null;
      recorder.ondataavailable = (event) => {
        if (!this.alive || version !== this.recordingVersion || !event.data.size) return;
        size += event.data.size;
        if (size > CAPTURE_MAX_BYTES) { invalid = true; this.finish(); } else chunks.push(event.data);
      };
      recorder.onerror = () => { invalid = true; this.finish(); };
      recorder.onstop = async () => {
        if (!this.alive || version !== this.recordingVersion) return;
        this.cancelTimer?.(); this.cancelTimer = null; this.recorder = null;
        const durationMs = this.stoppedElapsed ?? Math.round(this.deps.now() - this.started);
        const actualMime = captureMime(recorder.mimeType || chunks[0]?.type || "");
        if (invalid || !actualMime || !size || durationMs < 1000 || durationMs > CAPTURE_MAX_MS + 2000) {
          this.emit({ phase: this.state.stream ? "ready" : "off", message: "Rekaman belum dikirim. Rekam 1–60 detik dengan format MP4/WebM dan ukuran maksimal 20 MiB, lalu ulangi." }); return;
        }
        this.pending = { token, durationMs, blob: new Blob(chunks, { type: actualMime }) };
        await this.retrySave();
      };
      this.started = this.deps.now(); recorder.start(1000);
      this.emit({ phase: "recording", message: "Sedang merekam video tanpa audio. Maksimal 60 detik; rekaman akan otomatis disimpan saat batas tercapai." });
      this.cancelTimer = this.deps.later(() => this.finish(), CAPTURE_MAX_MS);
    } catch {
      if (this.alive && version === this.recordingVersion) this.emit({ phase: this.state.stream ? "ready" : "off", message: "Rekaman belum dimulai. Periksa sesi/koneksi dan dukungan MediaRecorder, lalu coba lagi." });
    }
  }
  finish() {
    if (!this.alive || !this.recorder || this.recorder.state === "inactive" || this.state.phase === "stopping") return;
    this.cancelTimer?.(); this.cancelTimer = null;
    this.stoppedElapsed = Math.round(this.deps.now() - this.started);
    this.emit({ phase: "stopping", message: "Menyelesaikan file video…" });
    this.recorder.stop();
  }
  async retrySave() {
    if (!this.alive || !this.pending || this.state.phase === "uploading") return;
    const pending = this.pending;
    this.emit({ phase: "uploading", message: "Mengirim video ke penyimpanan privat server. Tunggu konfirmasi…" });
    try {
      const saved = await this.deps.save(pending);
      if (!this.alive || this.pending !== pending) return;
      this.pending = null;
      this.emit({ phase: "saved", saved, message: "File dan metadata berhasil disimpan di server SafeSpace yang sama." });
    } catch {
      if (this.alive && this.pending === pending) this.emit({ phase: "pending", message: "Penyimpanan belum terkonfirmasi. Jangan tutup halaman. Tekan Coba simpan lagi; file dan identitas retry yang sama dipertahankan." });
    }
  }
  turnOff() {
    if (!this.alive) return;
    this.cameraRequest++;
    if (this.state.phase === "starting") this.recordingVersion++;
    this.finish(); release(this.state.stream);
    const keep = ["recording", "stopping", "uploading", "pending"].includes(this.state.phase);
    this.emit({ stream: null, ...(keep ? {} : { phase: this.state.saved ? "saved" : "off", message: "Kamera dimatikan. Rekaman yang sudah tersimpan tetap ada di server." }) });
  }
  dispose() {
    this.alive = false; this.cameraRequest++; this.recordingVersion++;
    this.cancelTimer?.(); this.cancelTimer = null;
    if (this.recorder && this.recorder.state !== "inactive") this.recorder.stop();
    release(this.state.stream);
    this.pending = null;
  }
}
