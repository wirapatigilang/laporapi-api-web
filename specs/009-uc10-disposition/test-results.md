# Hasil Black Box Testing: UC-10 Mendisposisikan Laporan dan Menugaskan Petugas Polres

Tanggal: 2026-11-30 (putaran ulang) · Lingkungan: Bun 1.4.4, ElysiaJS 1.4, SvelteKit + Svelte 5, PostgreSQL 16 (`lapor_api_test`), Chromium (Playwright) · Berkas uji: `tests/blackbox/web/uc10-disposition.test.ts`

| Kode | Lapis | Skenario | Teknik | Masukan / kondisi | Hasil yang diharapkan | Status |
|---|---|---|---|---|---|---|
| UJ-10.01 | Web, API | US1-1 | UC | Laporan Diverifikasi; pilih "Petugas Polres Sekadau"; catatan | Disposisi ke seluruh Instansi; Petugas Ditugaskan; Notifikasi Warga, Petugas Polres, Petugas Instansi, personel Polsek, Admin Polsek | Lulus |
| UJ-10.02 | API | US1-2 | EP | `GET /api/assignments` oleh Petugas Polres, Petugas BPBD, personel Polsek | `POLICE_OFFICER` + `canUpdateStatus: true`; `DISPOSITION` + `canUpdateStatus: false` | Lulus |
| UJ-10.03 | Web | US2-1 | EP | Petugas Polres tidak dipilih | "Pilih Petugas Polres yang ditugaskan"; status tetap | Lulus |
| UJ-10.04 | API | US2-2 | EP | Id Petugas Instansi; Petugas Polres nonaktif | 422 per kolom | Lulus |
| UJ-10.05 | API | US2-3 | DT | Laporan Diterima; disposisi kedua; Laporan Ditolak | 409 `INVALID_STATUS` | Lulus |
| UJ-10.06 | API | US1-3 | UC | Disposisi dari laporan ganda | Laporan ganda ikut Petugas Ditugaskan; Disposisi pada laporan utama | Lulus |
| UJ-10.07 | API | US2-4 | EP | Admin Polsek, Petugas Instansi, Petugas Polres | 403 | Lulus |

**Ringkasan:** 7 dari 7 lulus. Seluruh rangkaian setelah penyelarasan: **135/135 lulus**.

Riwayat: putaran pertama (2026-11-25, "Meneruskan Laporan ke Instansi") memakai pemilihan instansi dan penanda 60 menit; kasus lama diganti seluruhnya.

## Converge

FR-001–FR-006 punya kode dan kasus uji. Hasil: **converged**.


## Uji amandemen 2026-12-02 (permintaan tim mobile)

Tanggal: 2026-12-02 · Lingkungan: Bun 1.4.4, ElysiaJS 1.4, SvelteKit + Svelte 5, PostgreSQL 16 (`lapor_api_test`), Chromium (Playwright); API dijalankan dengan FIRMS tiruan (`:3199`) dan FCM tiruan (`:3198`, service account uji dari `tests/blackbox/fcm-test-account.ts`).

| Kode | Lapis | Skenario | Teknik | Masukan / kondisi | Hasil yang diharapkan | Status |
|---|---|---|---|---|---|---|
| UJ-10.08 | API | US1-3 | EP | Personel Polsek ditugaskan (Darurat) sebelum verifikasi, lalu disposisi dan penugasan Petugas Polres | `assignedAt` personel = waktu penugasan; Petugas Polres = waktu disposisi (lebih awal dari penugasannya); Petugas Instansi ≥ waktu disposisi | Lulus |

UJ-10.01–10.07 diuji ulang: 7/7 lulus. Seluruh rangkaian: **147/147 lulus** (137 kasus lama + 10 kasus baru).
