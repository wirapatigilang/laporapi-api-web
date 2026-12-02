# Hasil Black Box Testing: UC-09 Menetapkan Prioritas dan Mengerahkan Personel Polsek

Tanggal: 2026-11-30 (putaran ulang) · Lingkungan: Bun 1.4.4, ElysiaJS 1.4, SvelteKit + Svelte 5, PostgreSQL 16 (`lapor_api_test`), Chromium (Playwright) · Berkas uji: `tests/blackbox/web/uc09-priority.test.ts`

| Kode | Lapis | Skenario | Teknik | Masukan / kondisi | Hasil yang diharapkan | Status |
|---|---|---|---|---|---|---|
| UJ-09.01 | Web, API | US1-1 | UC | Admin Polsek membuka Notifikasi Laporan baru, memilih Darurat dengan catatan "Api dekat permukiman" | Prioritas Darurat; kegiatan `PRIORITY_SET` "Darurat. Api dekat permukiman"; status tetap Diterima; Notifikasi Admin Polres; tanda Darurat di Dasbor; dialog verifikasi "Prioritas dari Admin Polsek: Darurat." | Lulus |
| UJ-09.02 | Web, API | US1-2 | EP | Prioritas Tidak Darurat | Tombol Tugaskan Personel nonaktif; API 409 `NOT_EMERGENCY` | Lulus |
| UJ-09.03 | Web, API | US2-1 | UC | Darurat; Pilih Semua personel; konfirmasi | Penugasan tersimpan; kegiatan tercatat; personel menerima "Penugasan darurat" dan melihat Kejadian di `GET /api/assignments` | Lulus |
| UJ-09.04 | Web, API | US2-2 | ST | Personel dikerahkan, Admin Polres menolak, Admin Polsek menarik | Notifikasi penolakan menyebut personel masih dikerahkan; penarikan tercatat; personel menerima "Penarikan personel" | Lulus |
| UJ-09.05 | Web, API | US3-1 | DT | Penarikan sebelum ditolak; prioritas/penugasan setelah Diverifikasi | 409 `NOT_REJECTED` / `NOT_RECEIVED`; tombol terkunci | Lulus |
| UJ-09.06 | API | US3-2 | EP | Polsek lain, Admin Polres, petugas; prioritas "HIGH"; personel kosong / Polsek lain | 403; 422 per kolom | Lulus |

**Ringkasan:** 6 dari 6 lulus. Seluruh rangkaian setelah penyelarasan: **135/135 lulus**.

Riwayat: putaran pertama (2026-11-25, "Menyiagakan Personel Polsek") 5/5 lulus; kasus lama UJ-09.01–09.05 versi penyiagaan diganti seluruhnya.

## Converge

FR-001–FR-006 punya kode dan kasus uji. Hasil: **converged**.


## Uji amandemen 2026-12-02 (permintaan tim mobile)

Tanggal: 2026-12-02 · Lingkungan: Bun 1.4.4, ElysiaJS 1.4, SvelteKit + Svelte 5, PostgreSQL 16 (`lapor_api_test`), Chromium (Playwright); API dijalankan dengan FIRMS tiruan (`:3199`) dan FCM tiruan (`:3198`, service account uji dari `tests/blackbox/fcm-test-account.ts`).

| Kode | Lapis | Skenario | Teknik | Masukan / kondisi | Hasil yang diharapkan | Status |
|---|---|---|---|---|---|---|
| UJ-09.07 | API | butir 6 | EP | Dua personel Polsek Sekadau Hilir, hanya satu ditugaskan; laporan ditolak; personel ditarik | Notifikasi penugasan darurat dan penarikan hanya untuk personel yang ditugaskan; personel lain tanpa Notifikasi | Lulus |

UJ-09.01–09.06 diuji ulang: 6/6 lulus. Seluruh rangkaian: **147/147 lulus** (137 kasus lama + 10 kasus baru).
