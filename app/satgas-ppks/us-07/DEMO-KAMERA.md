# Demo kamera perangkat — US-07

Satu laptop Windows menjalankan **server SafeSpace + MariaDB + penyimpanan privat**. Laptop dan HP membuka URL server yang sama. Pratinjau kamera hanya ada pada perangkat perekam; sesudah disimpan, video dicari/diputar dari perangkat lain melalui US-07. Kamera fisik dihubungkan ke referensi logis **SIM-US06-A-01**, bukan otomatis dianggap sebagai CCTV kampus.

## 1. Siapkan laptop server baru

Gunakan source Sprint 2 lengkap, termasuk folder `us-06/`, `us-07/`, seluruh migration, dan wrapper route Monitoring CCTV. Gunakan Node yang memenuhi `node_modules/next/package.json` (Node 22 LTS atau versi yang dipakai tim), npm, MariaDB/MySQL lokal XAMPP port 3306. Dari root repo jalankan `npm ci` jika lockfile tersedia. Jangan menyalin `node_modules`, `.env`, credential, atau database pribadi anggota lain.

Buat konfigurasi lokal sendiri untuk nama variabel existing:

```dotenv
DATABASE_HOST=127.0.0.1
DATABASE_PORT=3306
DATABASE_USER=<akun-database-lokal>
DATABASE_PASSWORD=<password-lokal>
DATABASE_NAME=safe_space
DATABASE_URL=mysql://<user>:<password-yang-di-url-encode>@127.0.0.1:3306/safe_space
NEXTAUTH_SECRET=<secret-acak-lokal-yang-tetap>
NEXTAUTH_URL=http://127.0.0.1:3000
```

Placeholder harus diganti hanya di laptop server. Jangan unggah `.env` atau secret. Jangan ganti secret ketika server/HP sedang memakai sesi login. `REPORT_UPLOAD_DIR` opsional: default `.private-uploads` relatif root repo. Gunakan direktori lokal yang persisten dan dapat ditulis proses Next.js; subfolder `cctv` dibuat otomatis. Jangan tempatkan media di `public/`.

Administrator lokal menyiapkan database **development** `safe_space` jika belum ada. Jangan mengarahkan langkah ini ke production/database bersama. Untuk database existing: export struktur dan data lewat phpMyAdmin sebelum migration; jangan reset, db push, atau menjalankan seed global. Periksa semua SQL pending. Jika ada baseline gagal, tabel parsial, perubahan enum yang berisiko pada data existing, atau target tidak pasti, hentikan dan tinjau bersama tim.

```powershell
npx --no-install prisma migrate status --config prisma7.config.ts
# Setelah target dan migration pending ditinjau serta backup tersedia:
npx --no-install prisma migrate deploy --config prisma7.config.ts
npx --no-install prisma generate --config prisma7.config.ts
```

Migration katalog US-07 dan `add_us07_capture_format` diperlukan. Migration format hanya menambah MIME default `video/mp4` dan digest retry nullable. Existing MP4 dan laporan tidak dihapus. Restart dev server setelah Generate; jangan membiarkan proses dev lama menumpuk koneksi database.

## 2. Data demo dan akun Satgas (idempotent)

Database baru belum memiliki lokasi sentinel yang diperlukan provisioner US-06. Helper berikut **hanya** memeriksa/menambah referensi tersebut; konflik ID/nama menghentikan proses tanpa overwrite:

```powershell
node app/satgas-ppks/us-06/prepare-demo-local.mjs --dry-run
node app/satgas-ppks/us-06/prepare-demo-local.mjs --apply
node prisma/provision-us06-demo.mjs --dry-run
node prisma/provision-us06-demo.mjs --apply
```

Provisioner US-06 membuat tiga lokasi, tiga kamera, empat kasus fiktif dan dua akun sintetis (Satgas/Pelapor). Catat password acak akun Satgas yang dicetak sekali saat akun dibuat. Rerun melewati data identik dan tidak mengubah password existing; jangan memakai seed lama. Seluruh script menolak target selain `safe_space` loopback port 3306 dan memverifikasi hostname server lokal.

Empat MP4 sintetis resmi ikut version control di `app/satgas-ppks/us-07/fixtures/`, lengkap dengan ukuran/hash dan keterangan sumber. Installer memeriksa semua hash lalu menyalin ke penyimpanan privat; file existing berbeda dihentikan tanpa overwrite. Tidak ada file runtime/kamera fisik yang ikut fixture.

```powershell
node app/satgas-ppks/us-07/install-demo-fixtures.mjs --dry-run
node app/satgas-ppks/us-07/install-demo-fixtures.mjs --apply
node app/satgas-ppks/us-07/provision-demo.mjs --dry-run
node app/satgas-ppks/us-07/provision-demo.mjs --apply
```

Alternatif: buat ulang video sintetis menggunakan Python 3.11+, Pillow, dan FFmpeg dari sumber resmi. Tidak perlu melakukannya jika fixture resmi sudah diinstal:

```powershell
python -m pip install Pillow
python app/satgas-ppks/us-07/generate-demo-video.py --output .private-uploads/cctv --ffmpeg (Get-Command ffmpeg).Source
node app/satgas-ppks/us-07/provision-demo.mjs --dry-run
node app/satgas-ppks/us-07/provision-demo.mjs --apply
```

Jika `REPORT_UPLOAD_DIR` digunakan, arahkan `--output` ke subfolder `cctv` di direktori itu. Generator tidak menimpa file existing; provisioner memeriksa durasi video dan konflik sebelum INSERT. Jangan menyalin video orang nyata sebagai fixture. **FFmpeg/Pillow tidak diperlukan untuk perekaman browser**, hanya pembuatan fixture sintetis.

Jangan mengganti fixture resmi di Git dengan file generator baru tanpa meninjau ulang hash, ukuran dan isi. Installer hash hanya menerima artifact resmi yang ada di manifest. Output lokal generator dengan versi encoder berbeda dapat mempunyai hash berbeda walaupun gambar/durasinya sama; jangan menimpa file lokal tersebut otomatis.

## 3. Laptop saja

### Metode DroidCam yang telah diuji pengguna

Berdasarkan pengujian langsung pengguna (bukan klaim pengujian otomatis agent), perangkat **Samsung Galaxy A36 5G** dipakai sebagai kamera fisik, laptop Windows terhubung melalui **hotspot HP**, serta **DroidCam Client Windows** dan aplikasi **DroidCam Android** dijalankan. Konfigurasi koneksi DroidCam mengikuti aplikasi/operator; tidak ada merek atau device ID yang di-hardcode dalam kode SafeSpace.

1. Hubungkan DroidCam Android ke DroidCam Client Windows sampai **DroidCam Video** dikenali sebagai webcam laptop.
2. Jalankan server dari root repo dengan `npm run dev`.
3. Buka **`http://localhost:3000`** di browser laptop, login Satgas, lalu Monitoring CCTV → `SS-US06-DEMO-A` → `SIM-US06-A-01`.
4. Pilih **DroidCam Video**, tekan **Aktifkan kamera**, lalu **Mulai rekam** dan **Selesai & simpan**.
5. Tunggu konfirmasi file/metadata tersimpan. Cari periode **WIB** yang ditampilkan dan putar rekaman.

Pengguna melaporkan **preview, perekaman, penyimpanan, pencarian, playback, serta persistence setelah restart server berhasil** dengan metode ini. Video kamera fisik tetap berada di penyimpanan privat runtime dan tidak disertakan di Git. Metode ini menggunakan browser laptop, bukan browser HP untuk getUserMedia. **Pengujian browser HP melalui HTTPS belum dinyatakan berhasil**; Tailscale/mkcert di bawah adalah alternatif setup yang masih perlu diuji pada perangkat tim.

### Akses loopback alternatif

```powershell
npm run dev -- --webpack --hostname 127.0.0.1 --port 3000
```

Buka `http://127.0.0.1:3000/login`, login sebagai akun Satgas demo yang dibuat di laptop server. Pilih **Monitoring CCTV → SS-US06-DEMO-A → SIM-US06-A-01**. Browser memperlakukan HTTP loopback pada perangkat yang sama sebagai secure context untuk kamera. HP yang membuka `127.0.0.1` menunjuk HP itu sendiri, bukan laptop.

## 4. HP: HTTPS tepercaya ke server yang sama

Pilihan praktis: **Tailscale Serve** pada laptop server dan Tailscale pada HP, dengan akses tailnet yang diizinkan tim. Aktifkan HTTPS/MagicDNS sesuai panduan resmi. Ini akses privat tailnet, bukan publik/Funnel.

1. Operator memasang dan login Tailscale pada kedua perangkat; pastikan HP dapat mencapai laptop di tailnet.
2. Dapatkan nama HTTPS laptop dari output Serve. Atur **environment proses server** sebelum menjalankan Next.js (tidak perlu menimpa `.env`):

```powershell
$env:NEXTAUTH_URL = 'https://<nama-laptop>.<tailnet>.ts.net'
npm run dev -- --webpack --hostname 127.0.0.1 --port 3000
# Di terminal operator kedua:
tailscale serve --bg http://127.0.0.1:3000
tailscale serve status
```

3. Laptop dan HP membuka **nama HTTPS yang sama** dan login Satgas masing-masing. Jangan berganti antara HTTP/IP/domain ketika merekam; cookie sesi berbeda per origin.

Alternatif LAN tanpa Tailscale: operator memakai **mkcert**, membuat sertifikat dengan SAN IP LAN laptop saat ini, lalu memasang **rootCA.pem saja** sebagai CA tepercaya di laptop dan HP. Pada iOS, aktifkan full trust untuk root CA yang dipasang. Jangan pernah membagikan `rootCA-key.pem` atau private key server. Simpan sertifikat/key di luar repo.

```powershell
$certDir = Join-Path $env:LOCALAPPDATA 'SafeSpace-demo-certs'
New-Item -ItemType Directory -Force $certDir
mkcert -install
# Ganti dengan IPv4 LAN laptop server; sertifikat perlu dibuat ulang jika IP berubah.
$lanIp = '<IPv4-LAN-laptop>'
mkcert -cert-file "$certDir\server.pem" -key-file "$certDir\server-key.pem" localhost 127.0.0.1 '::1' $lanIp
$env:NEXTAUTH_URL = "https://${lanIp}:3000"
npm run dev -- --webpack --hostname 0.0.0.0 --port 3000 --experimental-https --experimental-https-cert "$certDir\server.pem" --experimental-https-key "$certDir\server-key.pem"
```

Pada Wi-Fi privat yang sama, operator mengizinkan port 3000 hanya pada profil jaringan privat bila firewall meminta. Buka `https://<IPv4-LAN-laptop>:3000` pada kedua perangkat. Instal trust CA secara manual sesuai perangkat; jangan melewati certificate warning atau menonaktifkan keamanan browser. `http://<IP-LAN>:3000` dan sertifikat yang belum dipercaya bukan setup kamera HP yang benar. Next.js experimental HTTPS sendiri belum berarti HP mempercayai sertifikatnya.

## 5. Alur presentasi

1. Pada HP atau laptop, pilih kasus A dan kamera A-01, tekan **Aktifkan kamera**. Berikan izin **video saja**.
2. Pilih depan/belakang atau perangkat hasil `enumerateDevices`. Kamera HP yang terhubung dan dikenali Windows sebagai webcam akan muncul di daftar laptop; tidak ada ID/merek yang di-hardcode.
3. **Mulai rekam**, tunggu minimal satu detik, lalu **Selesai & simpan**. Maksimal 60 detik/20 MiB. **Matikan kamera** melepas track; jika sedang merekam, file diselesaikan dan dikirim dulu.
4. Tunggu konfirmasi **file dan metadata tersimpan**. Waktu awal memakai jam server; durasi memakai clock monotonic perangkat (ada latensi jaringan saat mulai, bukan timestamp forensik frame).
5. Klik **Gunakan rentang ini di pencarian** atau catat tanggal/jam WIB yang disarankan. Pada laptop lain yang membuka **server HTTPS yang sama**, pilih kasus/kamera A-01 lalu cari rentang tersebut. Rekaman berlabel demo kamera perangkat tampil, bisa diputar melalui endpoint privat.
6. Bila upload gagal/timed out, jangan tutup halaman. **Coba simpan lagi** mempertahankan Blob, tiket dan identitas yang sama. Retry simultan/ack hilang tidak membuat INSERT ganda. Tiket retry berlaku 24 jam dengan sesi Satgas yang sama; file belum terkonfirmasi hanya ada di memori browser, sehingga reload dapat kehilangan kemampuan retry.

Tidak ada live streaming antarperangkat. Rekaman baru dapat dilihat perangkat lain **setelah upload dikonfirmasi**. Jangan mengganti kasus/kamera, meninggalkan halaman, atau mengganti sumber fisik selama ada rekaman belum selesai. Browser memberi peringatan saat meninggalkan halaman dengan data belum terkonfirmasi, tetapi peringatan tidak dijamin ketika OS mematikan browser HP. Track dilepas pada Matikan, pagehide, dan unmount.

Tombol **Tandai sebagai Bukti** di Informasi Rekaman Terpilih adalah placeholder **disabled**, tanpa navigasi/POST. TODO mengacu ke `selected.idRekaman`. Integrasi route/ID diserahkan kepada pemilik US-08/US-09; tidak ada implementasi penyimpanan cuplikan/timestamp atau fitur AI dari US lain.

## 6. Troubleshooting dan pengujian

- Izin ditolak: ubah izin kamera untuk origin HTTPS yang benar, lalu aktifkan ulang.
- Tidak ada kamera/perangkat sibuk: hubungkan sumber yang didukung OS, tutup aplikasi pemakai webcam, pilih perangkat yang tersedia. Browser tidak otomatis menjadikan HP webcam Windows; integrasi perangkat itu disiapkan operator/OS.
- Tidak bisa merekam: browser perlu MediaRecorder dengan dukungan MP4/WebM. Format dipilih lewat `isTypeSupported`; format aktual disimpan sebagai MIME dan disajikan sesuai MP4/WebM. Uji pemutaran lintas browser target; tidak ada transcode otomatis.
- 401/403: login Satgas pada origin yang sama; akun Pelapor tidak boleh mencari, mengirim atau membaca rekaman internal.
- Upload belum terkonfirmasi: retry dari halaman yang sama. File server yang tidak terhubung metadata akibat kegagalan DB tidak dihapus otomatis, agar commit yang ambigu tidak kehilangan media. Administrator dapat meninjau orphan secara terpisah setelah backup.
- Cadangkan DB **dan** direktori media privat bersama. Jangan commit media, CA/private key, credential, atau backup. Hindari memakai database berbeda pada HP dan laptop; seluruh browser harus menuju satu URL server.

```powershell
node --test app/satgas-ppks/us-06/monitoring-cctv.test.mjs app/satgas-ppks/us-07/us-07.test.mjs app/satgas-ppks/us-07/camera-demo.test.mjs
npm run lint -- app/satgas-ppks/us-07 app/api/satgas-ppks/monitoring-cctv
npx --no-install tsc --noEmit --incremental false
```

Tes mock menguji lifecycle, video tanpa audio, pemilihan sumber, retry/duplikasi dan otorisasi. Izin webcam nyata, iOS/Android, HTTPS trust, koneksi antarperangkat, orientasi kamera dan playback format perangkat tetap memerlukan uji fisik.

Pada baseline repo saat fitur ini disiapkan, TypeScript global masih dapat gagal karena `@jest/globals` pada tes US-01. Catat sebagai masalah baseline terpisah; jangan mengubah fitur anggota lain atau memasang package acak untuk menyamarkannya.

Referensi resmi: [getUserMedia dan secure context](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), [MediaRecorder.isTypeSupported](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static), [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve), [mkcert dan trust mobile](https://github.com/FiloSottile/mkcert), [FFmpeg](https://ffmpeg.org/download.html).
