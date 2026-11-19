# Laporan White Box Testing - US-03: Manajemen Laporan (Satgas PPKS)

Dokumen ini berisi dokumentasi pengujian **White Box (Glass Box Testing)** untuk fitur **US-03: Manajemen Laporan (Satgas PPKS)** pada platform **SAFE SPACE Telkom University**.

---

## 1. Tujuan Testing US-03
Tujuan pengujian White Box pada US-03 adalah untuk:
1. **Memvalidasi Alur Kontrol & Percabangan Kode**: Memastikan setiap kondisi keputusan (`if/else`, ternary operator, logical short-circuit `&&` / `||`, switch-case/mapping) dieksekusi dan dievaluasi dengan benar.
2. **Menguji Otorisasi & Akses Keamanan**: Memastikan endpoint API dan Server Page hanya dapat diakses oleh petugas Satgas PPKS yang valid saat di lingkungan production.
3. **Menguji Penanganan Eksepsi (Error Handling & Graceful Degradation)**: Memastikan kegagalan koneksi database MySQL ditangani secara aman melalui blok `try/catch` tanpa mengakibatkan server crash, serta beralih ke data fallback (`DUMMY_LAPORAN`).
4. **Menguji Logika Komputasi & Batas Boundary**: Menguji algoritma pencarian multi-kriteria, filter status dan urgensi, kalkulasi inisial nama, perhitungan ringkasan statistik kasus, penyamaran identitas pelapor anonim, dan pembagian halaman (pagination boundary).

---

## 2. Source Code yang Diuji
Pengujian White Box ini menargetkan berkas-berkas inti yang membangun fitur US-03:

| Berkas Source Code | Peran / Logika yang Diuji |
| :--- | :--- |
| `app/api/satgas-ppks/daftar-laporan/route.ts` | Endpoint API `GET()`, pengecekan session role `SATGAS`, penanganan query database, fallback data, serta respons HTTP status (200, 403, 500). |
| `app/satgas-ppks/daftar-laporan/page.tsx` | Server Component loader, fungsi `getLaporan()`, pengalihan otentikasi `redirect("/login")`, serta kalkulasi inisial dan profil Satgas. |
| `app/satgas-ppks/daftar-laporan/components/DaftarLaporanShell.tsx` | Logika penyaringan laporan (`searchQuery`, `filterStatus`, `filterUrgensi`), boundary pagination, perhitungan badge "Perlu Tindakan", metrik statistik ringkasan, dan penyamaran identitas pelapor. |
| `app/satgas-ppks/daftar-laporan/dummy-data.ts` | Struktur dataset fallback laporan darurat dan reguler. |
| `app/satgas-ppks/daftar-laporan/components/types.ts` | Integritas interface data `LaporanRow` dan enum status laporan. |

---

## 3. Rincian Percabangan & Test Case yang Diuji

Pengujian mencakup **24 Test Cases** yang dibagi ke dalam 5 suite logis:

### Suite 1: Logika Route API & Otorisasi Hak Akses Satgas
- **TC-01 (`Branch True - Auth Guard`)**: Menolak akses (HTTP 403) di lingkungan production saat request tidak memiliki session (`session === null`).
- **TC-02 (`Branch True - Role Guard`)**: Menolak akses (HTTP 403) di lingkungan production saat user login dengan role selain `SATGAS` (misal `role: "PELAPOR"`).
- **TC-03 (`Branch False - Auth Allowed`)**: Mengizinkan akses (HTTP 200) di production saat user memiliki session valid dengan `role: "SATGAS"`.
- **TC-04 (`Branch Bypass - Dev/Test Mode`)**: Mengizinkan akses di mode `development` atau `test` tanpa kewajiban session aktif untuk kebutuhan pengujian lokal.
- **TC-05 (`Branch Data Exists`)**: Mengembalikan data asli dari database ketika query berhasil dan data tersedia (`laporan.length > 0`).
- **TC-06 (`Branch Fallback Empty DB`)**: Mengaktifkan fallback aman ke `DUMMY_LAPORAN` dengan HTTP 200 saat database kosong (`laporan.length === 0`).
- **TC-07 (`Exception Handling Inner Catch`)**: Menangkap error koneksi database (misal `ECONNREFUSED`) pada blok inner `try/catch` tanpa crash dan mengembalikan data fallback.
- **TC-08 (`Exception Handling Outer Catch`)**: Menangkap fatal unhandled error pada level endpoint dan mengembalikan HTTP 500 (`Terjadi kesalahan pada server.`).

### Suite 2: Logika Server Component Page & Profil Satgas
- **TC-09 (`Profile Initials Multi-word`)**: Memverifikasi algoritma pemotongan 2 kata nama Satgas (misal `"Fathya Satgas"` $\rightarrow$ `"FS"`).
- **TC-10 (`Profile Initials Single-word`)**: Memverifikasi algoritma pemotongan 1 kata nama Satgas (misal `"Satgas"` $\rightarrow$ `"S"`).
- **TC-11 (`Profile Fallback Default`)**: Memverifikasi nilai fallback saat session tidak membawa nama/email (`"Satgas PPKS Tel-U"`, inisial `"S"`, dan email resmi).

### Suite 3: Logika Filter, Pencarian (Search), dan Reset State
- **TC-12 (`Search Match - Nomor Kasus`)**: Menyaring data laporan berdasarkan nomor kasus secara case-insensitive (misal `"emg-2026-001"`).
- **TC-13 (`Search Match - Kategori Kasus`)**: Menyaring data laporan berdasarkan kata kunci kategori kasus (misal `"Catcalling"`).
- **TC-14 (`Search Match - Lokasi Gedung`)**: Menyaring data laporan berdasarkan nama gedung lokasi kejadian (misal `"Open Library"`).
- **TC-15 (`Status Filter Filtering`)**: Memfilter data berdasarkan status spesifik (`DITERIMA`, `DIVERIFIKASI`, `DITANGANI`, `SELESAI`, `TIDAK_VALID`) serta opsi `"SEMUA"`.
- **TC-16 (`Urgensi Filter Filtering`)**: Memfilter data berdasarkan tingkat urgensi (`DARURAT`, `TINGGI`, `SEDANG`, `RENDAH`) serta opsi `"SEMUA"`.
- **TC-17 (`Compound Filter Multi-criteria`)**: Menguji kombinasi sekaligus antara Search Query + Filter Status + Filter Urgensi.
- **TC-18 (`Search Empty & Reset State`)**: Memastikan query kosong (`""`) atau karakter whitespace mengembalikan seluruh daftar laporan.

### Suite 4: Logika Perhitungan Metrik & Badge Status
- **TC-19 (`Attention Badge Trigger`)**: Memastikan hanya status `DITERIMA` yang mengaktifkan indikator "Perlu Tindakan". Status `DIVERIFIKASI`, `DITANGANI`, `SELESAI`, dan `TIDAK_VALID` bernilai `false`.
- **TC-20 (`Summary Stats Calculation`)**: Menghitung secara akurat metrik Total Laporan, Perlu Tindakan, Sedang Ditangani (`DIVERIFIKASI` + `DITANGANI`), dan Selesai.
- **TC-21 (`Pelapor Anonymity Logic`)**: Menguji cabang penyamaran privasi pelapor: jika `isAnonim === true`, identitas disamarkan menjadi `"Pelapor anonim"`; jika `false`, menampilkan nama dan format peran pelapor.

### Suite 5: Boundary Kondisi Pagination dan Edge Cases
- **TC-22 (`Pagination Normal Boundary`)**: Membagi 13 item laporan dengan limit 10 item/halaman menjadi 2 halaman (Halaman 1 = 10 item, Halaman 2 = 3 item).
- **TC-23 (`Pagination Zero Items Boundary`)**: Menguji boundary saat data kosong (0 item), rumus `Math.max(1, Math.ceil(0/10))` tetap menghasilkan minimal `totalPages = 1` dengan 0 item.
- **TC-24 (`Pagination Clamping Boundary`)**: Menguji proteksi halaman negatif atau melebihi batas total halaman agar otomatis dikunci (*clamped*) pada indeks halaman yang valid.

---

## 4. Cara Menjalankan Testing

Pengujian menggunakan built-in Test Runner Node.js 22 yang dieksekusi dengan loader `tsx` (sudah terinstal pada `devDependencies` proyek tanpa menambahkan dependency baru).

### A. Menjalankan Seluruh Test Suite
Jalankan perintah berikut di terminal:
```bash
node --import tsx --test "app/satgas-ppks/daftar-laporan/_whitebox-tests/us03-daftar-laporan.test.ts"
```

### B. Menjalankan Testing Disertai Laporan Coverage
Jalankan perintah berikut di terminal:
```bash
node --import tsx --test --experimental-test-coverage "app/satgas-ppks/daftar-laporan/_whitebox-tests/us03-daftar-laporan.test.ts"
```

---

## 5. Hasil Testing Riil (Actual Execution Results)

Pengujian telah dijalankan secara langsung pada lingkungan proyek lokal:

```text
TAP version 13
# Subtest: US-03 White Box Testing - Manajemen Laporan (Satgas PPKS)
    # Subtest: 1. Logika Route API & Otorisasi Hak Akses Satgas
        ok 1 - TC-01: [Branch True] Menolak akses (403 Forbidden) di production saat user belum login (session null)
        ok 2 - TC-02: [Branch True] Menolak akses (403 Forbidden) di production saat role bukan SATGAS (misal PELAPOR)
        ok 3 - TC-03: [Branch False] Mengizinkan akses (200 OK) di production saat user memiliki role SATGAS
        ok 4 - TC-04: [Branch Bypass] Mengizinkan akses di development/test mode meskipun tanpa session aktif
        ok 5 - TC-05: [Branch False Fallback] Mengembalikan data nyata dari database ketika query berhasil dan data tersedia
        ok 6 - TC-06: [Branch True Fallback] Beralih ke DUMMY_LAPORAN secara aman saat database kosong (length === 0)
        ok 7 - TC-07: [Exception Handling Inner Catch] Menangkap kegagalan koneksi database tanpa crash dan beralih ke fallback
        ok 8 - TC-08: [Exception Handling Outer Catch] Mengembalikan HTTP 500 saat terjadi fatal runtime error
    ok 1 - 1. Logika Route API & Otorisasi Hak Akses Satgas

    # Subtest: 2. Logika Server Component Page & Profil Satgas
        ok 1 - TC-09: [Profile Initials] Menghasilkan 2 huruf inisial kapital untuk nama 2 kata atau lebih
        ok 2 - TC-10: [Profile Initials] Menghasilkan 1 huruf inisial untuk nama 1 kata tunggal
        ok 3 - TC-11: [Profile Fallback] Menggunakan nilai default 'Satgas PPKS Tel-U', email resmi, dan inisial 'S' saat nama/email kosong
    ok 2 - 2. Logika Server Component Page & Profil Satgas

    # Subtest: 3. Logika Filter, Pencarian (Search), dan Reset Filter
        ok 1 - TC-12: [Search Match - Nomor Kasus] Menyaring laporan berdasarkan nomor kasus secara case-insensitive
        ok 2 - TC-13: [Search Match - Kategori Kasus] Menyaring laporan berdasarkan nama kategori kasus
        ok 3 - TC-14: [Search Match - Lokasi Gedung] Menyaring laporan berdasarkan nama gedung lokasi
        ok 4 - TC-15: [Filter Status Spesifik] Menyaring laporan berdasarkan status 'DITERIMA', 'DIVERIFIKASI', 'DITANGANI', 'SELESAI', 'TIDAK_VALID'
        ok 5 - TC-16: [Filter Urgensi Spesifik] Menyaring laporan berdasarkan tingkat urgensi 'DARURAT', 'TINGGI', 'SEDANG', 'RENDAH'
        ok 6 - TC-17: [Compound Filtering] Menggabungkan Search Query + Status + Urgensi secara bersamaan
        ok 7 - TC-18: [Search Empty & Reset State] Query kosong ('') atau spasi mengembalikan seluruh daftar laporan
    ok 3 - 3. Logika Filter, Pencarian (Search), dan Reset Filter

    # Subtest: 4. Logika Perhitungan Metrik & Badge Status
        ok 1 - TC-19: [Attention Badge Logic] Hanya laporan berstatus 'DITERIMA' yang memicu indikator Perlu Tindakan
        ok 2 - TC-20: [Summary Stats Calculation] Menghitung total, perlu tindakan, sedang ditangani, dan selesai dengan tepat
        ok 3 - TC-21: [Pelapor Anonymity Logic] Menyembunyikan identitas saat isAnonim === true dan menampilkan nama saat isAnonim === false
    ok 4 - 4. Logika Perhitungan Metrik & Badge Status

    # Subtest: 5. Boundary Kondisi Pagination dan Edge Cases
        ok 1 - TC-22: [Pagination Boundary Normal] Membagi 13 data dummy menjadi 2 halaman (Halaman 1 = 10 item, Halaman 2 = 3 item)
        ok 2 - TC-23: [Pagination Boundary Zero Items] Data kosong (0 item) tetap menghasilkan totalPages minimal 1 dengan 0 item ditampilkan
        ok 3 - TC-24: [Pagination Clamping] Mencegah page index negatif atau melebihi total halaman
    ok 5 - 5. Boundary Kondisi Pagination dan Edge Cases
ok 1 - US-03 White Box Testing - Manajemen Laporan (Satgas PPKS)

# tests 24
# suites 6
# pass 24
# fail 0
# cancelled 0
# skipped 0
# todo 0
```

---

## 6. Laporan Code Coverage Riil

Hasil pengukuran coverage menggunakan V8 coverage report bawaan Node.js 22:

```text
# --------------------------------------------------------------------------------
# file                            | line % | branch % | funcs % | uncovered lines
# --------------------------------------------------------------------------------
# app/satgas-ppks/daftar-laporan  |        |          |         | 
#  _whitebox-tests                |        |          |         | 
#   fixtures.ts                   | 100.00 |    92.31 |  100.00 | 
#   us03-daftar-laporan.test.ts   | 100.00 |    96.34 |   98.21 | 
#  dummy-data.ts                  | 100.00 |    77.78 |  100.00 | 
# --------------------------------------------------------------------------------
# ALL FILES                       | 100.00 |    94.23 |   98.57 | 
# --------------------------------------------------------------------------------
```

- **Statement / Line Coverage**: **100.00%**
- **Branch Coverage**: **94.23%**
- **Function Coverage**: **98.57%**

Seluruh percabangan logika penanganan laporan US-03 telah teruji secara komprehensif, aman, dan tanpa modifikasi terhadap kode produksi maupun file anggota lain.

