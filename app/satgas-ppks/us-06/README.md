# US-06 — Identifikasi CCTV berdasarkan lokasi kasus (PSSPWA-48)

Halaman `/satgas-ppks/monitoring-cctv` memakai sidebar/header Satgas existing.
Satgas mencari dan memilih nomor kasus, membaca master lokasi serta detail lokasi
bebas sebagai konteks, lalu memilih kamera aktif yang terhubung ke master lokasi
kasus. Pilihan bersifat lokal selama kasus aktif. Pergantian kasus membuang
pilihan lama; AbortController dan generation token mencegah respons usang.

API yang tetap:

- `GET /api/satgas-ppks/monitoring-cctv/kasus?q=...&cursor=...`
- `GET /api/satgas-ppks/monitoring-cctv/kasus/[idLaporan]/kamera`

Keduanya memeriksa session SATGAS dan keberadaan akun di server. DTO tidak
mengirim identitas pelapor, kronologi, credential, atau URL streaming. Lokasi
sentinel SOS dibedakan dari lokasi valid tanpa kamera. US-06 memakai relasi
existing `Laporan → Lokasi ← CCTV`; tidak memerlukan migration baru.

## Master data demo lokal

Siapkan dependency proyek dan database development lokal `safe_space`, runtime
`DATABASE_*` dan Prisma `DATABASE_URL` yang cocok, loopback port 3306. Jangan
menyalin credential anggota lain. Terapkan migration repository hanya setelah
backup/peninjauan target dan SQL pending; jangan reset atau menjalankan seed global.

```powershell
node app/satgas-ppks/us-06/prepare-demo-local.mjs --dry-run
node app/satgas-ppks/us-06/prepare-demo-local.mjs --apply
node prisma/provision-us06-demo.mjs --dry-run
node prisma/provision-us06-demo.mjs --apply
```

Helper pertama menyediakan sentinel lokasi tidak diketahui bila belum ada.
Provisioner menyediakan satu kategori sintetis, lokasi A/B/C, tiga kamera, empat
laporan fiktif, dan akun demo Satgas/Pelapor. Tidak ada orang atau kejadian nyata.
Credential aplikasi acak dihasilkan saat akun baru dibuat; tidak disimpan dalam
source. Data identik dilewati, benturan ID/nama/email menghentikan transaksi tanpa
overwrite. Seluruh penambahan atomik, target/hostname lokal diperiksa lebih dahulu.
Simpan credential hasil provisioning secara lokal, jangan masukkan ke Git/Jira.

Kasus: `SS-US06-DEMO-A` (dua kamera), `SS-US06-DEMO-B` (satu kamera),
`SS-US06-DEMO-C` (tanpa kamera), `SS-US06-DEMO-UNKNOWN` (belum dipetakan).
Kamera logis `SIM-US06-*` tidak menyediakan streaming fisik.

```powershell
node --test app/satgas-ppks/us-06/monitoring-cctv.test.mjs
npm run lint -- app/satgas-ppks/us-06 app/satgas-ppks/monitoring-cctv app/api/satgas-ppks/monitoring-cctv/kasus
```

Sumber requirement yang tersedia: user story US-06 dalam instruksi tim dan file
tugas US-06 pada root repo. File tugas itu hanya memuat identitas, tanpa acceptance
criteria tambahan; README ini menjelaskan kontrak implementasi, bukan menambah
persyaratan Jira. Pencarian/pemutaran rekaman diintegrasikan terpisah oleh US-07.
