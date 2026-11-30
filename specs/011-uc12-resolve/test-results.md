# Hasil Black Box Testing: UC-12 Menyelesaikan Pemadaman

Tanggal: 2026-11-30 (putaran ulang) · Lingkungan: Bun 1.4.4, ElysiaJS 1.4, SvelteKit + Svelte 5, PostgreSQL 16 (`lapor_api_test`), Chromium (Playwright) · Berkas uji: `tests/blackbox/uc12-resolve.test.ts`

| Kode | Lapis | Skenario | Teknik | Masukan / kondisi | Hasil yang diharapkan | Status |
|---|---|---|---|---|---|---|
| UJ-12.01 | API, Web | US1-1 | UC | Kejadian dengan satu laporan ganda, Penanganan Berlangsung; Petugas Polres menyelesaikan | 200; utama dan ganda Penanganan Selesai; `is_open = true`, `resolved_at` terisi; Notifikasi "mohon konfirmasi" ke dua Warga; Notifikasi Admin Polres, Admin Polsek, BPBD; `canClose: true`, selisih `autoCloseAt` 72 jam; web menampilkan "ditutup otomatis" tanpa `resolve-button` | Lulus |
| UJ-12.02 | API | US2-1 | ST | Masih Petugas Ditugaskan | 409 "Status hanya boleh maju satu tahap: dari Petugas Ditugaskan ke Penanganan Berlangsung, bukan Penanganan Selesai" | Lulus |
| UJ-12.03 | API | US2-2 | EP | Admin Polres, Admin Polsek, Petugas Instansi lewat `/resolve` dan `/status` | 403 | Lulus |
| UJ-12.04 | API | US2-3 | EP, ST | Petugas Polres lain; selesai lewat `/status` lalu `/resolve` lagi | 403; 409 | Lulus |
| UJ-12.05 | API | US1-2 | BVA | Laporan baru 30 m dari Kejadian Penanganan Selesai | Kejadian baru, bukan laporan ganda | Lulus |

**Ringkasan:** 5 dari 5 lulus. Seluruh rangkaian setelah penyelarasan: **135/135 lulus**.

Riwayat: putaran pertama (2026-11-25) menguji Admin Polres lewat web dan tiket ditutup; kasus lama diganti seluruhnya.

## Converge

FR-001–FR-005 punya kode dan kasus uji. Hasil: **converged**.
