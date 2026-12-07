# Fixture video sintetis resmi US-07

Keempat MP4 dibuat oleh `../generate-demo-video.py`: kanvas/grid, titik bergerak,
kode kamera dan jam WIB yang bertambah. Tidak ada kamera fisik, audio, orang,
atau kasus nyata. Sampel frame awal/tengah/akhir dan full decode diaudit sebelum
commit. `manifest.json` merekam ukuran dan SHA-256 file yang disetujui.

| File | Kamera | Periode WIB, 6 Desember 2026 | Byte |
|---|---|---|---:|
| us07-demo-a1-1.mp4 | SIM-US06-A-01 | 19:30:00–19:32:00 | 699018 |
| us07-demo-a1-2.mp4 | SIM-US06-A-01 | 19:35:00–19:36:00 | 349842 |
| us07-demo-a2-1.mp4 | SIM-US06-A-02 | 19:30:00–19:32:00 | 701349 |
| us07-demo-b1-1.mp4 | SIM-US06-B-01 | 19:30:00–19:31:00 | 350157 |

File di sini adalah sumber fixture untuk version control, **bukan** direktori
upload runtime atau URL publik. Installer menyalin hanya file dengan hash sesuai
manifest ke direktori privat. File lama berbeda tidak ditimpa. Record katalog
ditambahkan terpisah oleh provisioner setelah target database lokal diverifikasi.

```powershell
node app/satgas-ppks/us-07/install-demo-fixtures.mjs --dry-run
node app/satgas-ppks/us-07/install-demo-fixtures.mjs --apply
node app/satgas-ppks/us-07/provision-demo.mjs --dry-run
node app/satgas-ppks/us-07/provision-demo.mjs --apply
```

Lihat `../DEMO-KAMERA.md` untuk migration, master data US-06, dan autentikasi.
Jangan memasukkan rekaman fisik atau file lain dari `.private-uploads` ke sini.
