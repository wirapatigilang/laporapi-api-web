# Hasil Black Box Testing: UC-13 Menyatakan Pemadaman Selesai

Tanggal: 2026-11-30 · Lingkungan: Bun 1.4.4, ElysiaJS 1.4, SvelteKit + Svelte 5, PostgreSQL 16 (`lapor_api_test`), Chromium (Playwright) · Berkas uji: `tests/blackbox/uc13-close.test.ts`

| Kode | Lapis | Skenario | Teknik | Masukan / kondisi | Hasil yang diharapkan | Status |
|---|---|---|---|---|---|---|
| UJ-13.01 | API | US1-1 | UC | Pembuat laporan utama menutup Kejadian dengan satu laporan ganda | 200; utama dan ganda `CLOSED`; `is_open = false`; riwayat oleh Warga; Notifikasi pelapor ganda, Admin Polres, Admin Polsek, Petugas Polres; `canClose: false` | Lulus |
| UJ-13.02 | API | US1-2 | EP | Pembuat laporan ganda menutup; pembuat utama menutup lagi | 200; 409 `ALREADY_CLOSED` | Lulus |
| UJ-13.03 | API | US3-1 | ST | Penanganan Berlangsung | 409 `NOT_RESOLVED`; `canClose: false` | Lulus |
| UJ-13.04 | API | US3-2 | EP | Warga lain; Admin Polres; Petugas Polres | 403/404; 403; 403 | Lulus |
| UJ-13.05 | API | US1-3 | UC | Detail Warga saat Penanganan Selesai | `canClose: true`; `autoCloseAt − resolvedAt = 72 jam` | Lulus |
| UJ-13.06 | API | US2-1 | BVA | `resolved_at` = sekarang − 71 j 59 m; lalu − 72 j | Tetap `RESOLVED`; lalu `CLOSED` oleh Sistem dengan catatan; Notifikasi Admin; `close` 409 | Lulus |
| UJ-13.07 | API | US3-3 | BVA | Laporan baru 30 m dari Kejadian Laporan Ditutup | Kejadian baru | Lulus |
| UJ-13.08 | Web | US4-1 | UC | Admin Polres membuka detail Laporan Ditutup | "Laporan Ditutup" tampil; Verifikasi dan Tolak nonaktif | Lulus |

**Ringkasan:** 8 dari 8 lulus. Seluruh rangkaian setelah penyelarasan: **135/135 lulus**.

## Converge

FR-001–FR-007 punya kode dan kasus uji. Hasil: **converged**.
