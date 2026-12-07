# White Box Testing - US-11: Riwayat Aktivitas & Jejak Perubahan Kasus (Audit Trail Satgas PPKS)

Dokumen ini mendokumentasikan pengujian **White Box (Glass Box Testing)** untuk fitur **US-11** di `app/satgas-ppks/daftar-laporan/[id]/`.

---

## 1. Berkas yang Diuji

| Berkas | Peran / Cakupan |
| :--- | :--- |
| `audit-log.ts` | Agregator read-only riwayat aktivitas dari database (`getAuditTrailByLaporanId`, `buildAuditActivitiesFromRaw`), klasifikasi 6 jenis aktivitas, penyamaran identitas anonim, pengurutan kronologis (`sortAuditActivities`), serta logger append-only (`recordAuditActivity`). |
| `components/AuditTrailTimeline.tsx` | Komponen UI timeline kronologis read-only dengan tombol pengurutan `Terbaru`/`Terlama`, filter kategori aktivitas, badge `Read-only · Permanen`, serta metadata pelaku & timestamp WIB. |

---

## 2. Daftar Test Case (6 Test Cases)

- `TC-01`: Mengagregasi perubahan status, penambahan bukti, penghapusan bukti, perubahan hasil pemeriksaan, keputusan, dan tindakan lanjutan dari sumber tabel database.
- `TC-02`: Fungsi append-only `recordAuditActivity` mencatat aktivitas otomatis ke `RiwayatPenanganan` dan menolak input metadata kosong.
- `TC-03`: Kelengkapan metadata (`timestamp`, `pelaku.nama`, `pelaku.id`, `pelaku.role`, `jenisAktivitas`, `immutable: true`) serta penyamaran identitas pelapor saat `isAnonim === true`.
- `TC-04`: Pengurutan kronologis `desc` (Terbaru) dan `asc` (Terlama).
- `TC-05`: Immutability — memastikan modul `audit-log.ts` tidak mengekspor operasi `update`/`edit`/`delete` serta menangani error koneksi DB secara aman.
- `TC-06`: Rendering komponen `AuditTrailTimeline` beserta kontrol `Terbaru`/`Terlama`, filter kategori, metadata pelaku & waktu, state error, dan ketiadaan tombol edit/hapus.

---

## 3. Cara Menjalankan Test

```bash
node --import tsx "app/satgas-ppks/daftar-laporan/[id]/_whitebox-tests/us11-audit-trail.test.ts"
```
