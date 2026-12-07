# White Box Testing - US-04: Detail Laporan Kasus & Manajemen Status Penanganan (Satgas PPKS)

Dokumen ini mendokumentasikan pengujian **White Box (Glass Box Testing)** untuk fitur **US-04** di folder `app/satgas-ppks/daftar-laporan/[id]/`.

---

## 1. Berkas yang Diuji

| Berkas | Cakupan Pengujian |
| :--- | :--- |
| `constants.ts` | Validasi enum `StatusLaporan`, validasi payload pembaruan status, penyamaran privasi pelapor (`maskPelaporByPrivacy`), ringkasan pihak terlibat, dan formatter waktu WIB. |
| `service.ts` | Verifikasi akun Satgas dari session (`verifySatgasActor`), pengambilan detail kasus (`getDetailKasusById`), proteksi PII anonim di server, serta transaksi atomik pembaruan status + pencatatan `RiwayatPenanganan` (`updateKasusStatus`). |
| `status/route.ts` | Handler HTTP `PATCH`, proteksi cross-origin & `Content-Type`, respons status `200`, `400`, `403`, `404`, `415`. |
| `page.tsx` | Guard autentikasi `redirect("/login")` dan penanganan kasus tidak ditemukan `notFound()`. |
| `components/*` | Rendering server-side (`renderToStaticMarkup`) pada `InformasiLaporanCard.tsx`, `BuktiPendukungCard.tsx`, `StatusUpdateForm.tsx`, dan `StatusHistoryPanel.tsx`. |

---

## 2. Daftar Test Case (16 Test Cases / 4 Suites)

1. **Suite 1 — Validasi Status, Privasi Pelapor, dan Ringkasan Pihak Terlibat**
   - `TC-01`: Penyamaran seluruh identitas pelapor ketika `isAnonim === true` (AC-01.5)
   - `TC-02`: Penampilan identitas lengkap pelapor ketika `isAnonim === false` (AC-01.5)
   - `TC-03`: Ringkasan pihak terlibat berdasarkan peran dan penanganan daftar kosong (AC-01.3)
   - `TC-04`: Validasi enum `StatusLaporan` sesuai schema Prisma (`DITERIMA`, `DIVERIFIKASI`, `DITANGANI`, `SELESAI`, `TIDAK_VALID`) (AC-02)
   - `TC-05`: Penolakan payload tidak valid, status sama dengan saat ini, dan catatan > 500 karakter (AC-02)
   - `TC-06`: Pemformatan tanggal WIB dan inisial petugas Satgas PPKS

2. **Suite 2 — Service Layer: Auth Guard, Fetch Detail Kasus, dan Transaksi Audit Trail Status**
   - `TC-07`: Penolakan akses (`401`/`403`) saat session kosong, role bukan `SATGAS`, atau akun Satgas tidak terdaftar
   - `TC-08`: Pengambilan detail laporan dan jaminan PII pelapor anonim tidak ikut terserialisasi (AC-01)
   - `TC-09`: Penanganan `NOT_FOUND` untuk ID invalid/kosong dan `ERROR` saat koneksi database gagal
   - `TC-10`: Transaksi atomik pembaruan status dan pencatatan otomatis `statusLama -> statusBaru`, `satgasId`, `satgasNama`, dan `createdAt` (AC-02, AC-03, AC-04)

3. **Suite 3 — HTTP Route Handler PATCH Status & Server Page Guards**
   - `TC-11`: Proteksi lintas origin (`403`), MIME non-JSON (`415`), dan role non-SATGAS (`403`)
   - `TC-12`: Alur sukses `PATCH` (`200`) serta penanganan laporan tidak ditemukan (`404`)
   - `TC-13`: Guard `page.tsx` mengarahkan ke `/login` saat belum terautentikasi dan memanggil `notFound()` saat laporan tidak ditemukan

4. **Suite 4 — Rendering Komponen UI Detail Kasus, Bukti, Privasi, Form Status, dan Riwayat**
   - `TC-14`: Rendering kronologi, lokasi, waktu, pihak terlibat, serta penyamaran identitas pelapor anonim (AC-01)
   - `TC-15`: Rendering daftar bukti pendukung `/api/laporan/bukti/[idBukti]`, referensi CCTV tertaut, serta state kosong (AC-01.4)
   - `TC-16`: Rendering dropdown seluruh opsi status `StatusLaporan` dan kronologi `Riwayat Status` dengan transisi status + nama/ID petugas PPKS (AC-02, AC-04)

---

## 3. Cara Menjalankan Test

Karena folder menggunakan dynamic route `[id]` (yang dibaca sebagai karakter kelas glob oleh `node --test`), jalankan langsung menggunakan runner `tsx`:

```bash
node --import tsx "app/satgas-ppks/daftar-laporan/[id]/_whitebox-tests/us04-detail-laporan.test.ts"
```
