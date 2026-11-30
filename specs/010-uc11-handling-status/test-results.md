# Hasil Black Box Testing: UC-11 Memulai Penanganan

Tanggal: 2026-11-30 (putaran ulang) · Lingkungan: Bun 1.4.4, ElysiaJS 1.4, PostgreSQL 16 (`lapor_api_test`) · Berkas uji: `tests/blackbox/uc11-handling.test.ts`

| Kode | Lapis | Skenario | Teknik | Masukan / kondisi | Hasil yang diharapkan | Status |
|---|---|---|---|---|---|---|
| UJ-11.01 | API | US1-1 | UC | Petugas Polres yang ditugaskan, `IN_PROGRESS`, catatan "Tiba di lokasi, pemadaman dimulai" | 200; Penanganan Berlangsung; riwayat; Notifikasi Warga (nama, tanpa posisi), Admin Polres, Admin Polsek; `canUpdateStatus: true` | Lulus |
| UJ-11.02 | API | US1-2 | UC | Dari laporan ganda | Laporan utama dan ganda Penanganan Berlangsung | Lulus |
| UJ-11.03 | API | US2-1 | ST | Berlangsung → Berlangsung; → `ASSIGNED`; `DONE` | 409 dengan pesan maju satu tahap; 422; 422 | Lulus |
| UJ-11.04 | API | US2-2 | EP | Petugas Polres lain | 403 `NOT_ASSIGNED`; detail 403 | Lulus |
| UJ-11.05 | API | US2-3 | EP | Petugas BPBD, personel Polsek, Admin Polsek, Admin Polres | 403 | Lulus |
| UJ-11.06 | API | US2-4 | DT | Laporan Diterima, Diverifikasi | 403 | Lulus |

**Ringkasan:** 6 dari 6 lulus. Seluruh rangkaian setelah penyelarasan: **135/135 lulus**.

Riwayat: putaran pertama (2026-11-25) menguji Petugas Instansi lewat web; kasus lama diganti seluruhnya.

## Converge

FR-001–FR-004 punya kode dan kasus uji. Hasil: **converged**.
