# Hasil Black Box Testing: UC-06 Melihat Daftar dan Peta Laporan

Tanggal: 2026-11-25 · Lingkungan: Bun 1.4.4, ElysiaJS 1.4.32, SvelteKit 3.4 + Svelte 5.57, Leaflet 1.9.4, PostgreSQL 16.15 (`lapor_api_test`), Chromium (Playwright 1.63), layanan NASA FIRMS tiruan (`tests/blackbox/firms-mock.ts`) · Berkas uji: `tests/blackbox/web/uc06-dashboard.test.ts`

| Kode | Lapis | Skenario | Teknik | Masukan / kondisi | Hasil yang diharapkan | Status |
|---|---|---|---|---|---|---|
| UJ-06.01 | Web | US1-1 | UC | Kejadian A (1 laporan ganda, Diterima) dan B (Diverifikasi) | Satu baris dan satu penanda per Kejadian; warna penanda sesuai status; jumlah ganda 1 dan 0 | Lulus |
| UJ-06.02 | Web, API | US1-2 | EP | Saringan Diterima + Nanga Mahap + 10 Maret 2026; saringan Polsek Nanga Mahap | Hanya Kejadian yang sesuai di daftar dan peta | Lulus |
| UJ-06.03 | Web | US1-3 | EP | Selesai, 1–2 Januari 2000 | "Tidak ada laporan" | Lulus |
| UJ-06.04 | Web, API | US2-1 | EP | Operator Polsek Sekadau Hilir | Hanya laporan wilayahnya | Lulus |
| UJ-06.05 | Web | US3-1 | EP | Laporan baru dikirim saat dasbor terbuka | Muncul paling atas dengan penanda "baru", penanda peta berdenyut, halaman tidak dimuat ulang | Lulus |
| UJ-06.06 | Web | US4-1 | UC | Laporan dengan EXIF 80 m dan satu laporan ganda | Foto, koordinat, akurasi, EXIF + "Selisih lokasi foto: 80 m", waktu, keterangan, nama dan nomor HP Warga, laporan ganda, riwayat | Lulus |
| UJ-06.07 | Web | US2-2 | EP | Operator membuka detail di wilayahnya | Nomor HP Warga utuh | Lulus |
| UJ-06.08 | Web, API | US4-2 | EP | Titik panas tiruan 800 m (dan satu di sudut kotak > 5 km) | Jumlah 1, terdekat 795–805 m; status tetap Diterima | Lulus |
| UJ-06.09 | Web | US4-3 | EP | FIRMS tiruan menjawab 503 | Detail tetap tampil, "Data titik panas tidak tersedia" | Lulus |
| UJ-06.10 | API | US2-3 | EP | Operator meminta detail dan foto di luar wilayah | 403 | Lulus |
| UJ-06.11 | API | FR-002 | EP | Warga meminta `GET /api/incidents` | 403 | Lulus |
| UJ-06.12 | API | FR-001 | EP | `status=PENDING`, `from=10-03-2026` | 422 dengan pesan pada `status` dan `from` | Lulus |

**Ringkasan:** 12 dari 12 kasus uji lulus pada putaran pertama. Regresi UC-01, UC-02, UC-04: lulus. Seluruh rangkaian: **66/66 lulus**.

**Catatan pemeriksaan manual (tangkapan layar):** ubin peta OpenStreetMap tidak termuat di lingkungan uji karena akses jaringan ke peladen ubin dibatasi; penanda dan saringan tetap berfungsi. Ditambahkan keterangan warna pada peta detail agar titik laporan, titik foto, dan titik panas dapat dibedakan.

## Converge

Semua FR-001–FR-008 punya kode dan kasus uji; tidak ada tugas tambahan. Hasil: **converged**.


## Uji ulang 2026-11-30 (amandemen requirement mobile v0.7 + BPMN)

UJ-06.01–06.12: 12/12 lulus. Kasus yang berubah: UJ-06.04 dan UJ-06.07 (Admin Polsek), UJ-06.10 (Admin Polsek di luar wilayah). Seluruh rangkaian: **135/135 lulus**.


## Uji 2026-12-01 (amandemen batas Kecamatan di peta)

| Kode | Lapis | Acuan | Teknik | Masukan | Hasil yang diharapkan | Status |
|---|---|---|---|---|---|---|
| UJ-06.13 | API | FR-009 | EP | `GET /api/districts/boundaries` oleh Admin Polres, Admin Polsek, Warga, Petugas Polres, tanpa token | 200 FeatureCollection tujuh Kecamatan (kode 61.09.01–07) dengan Polsek bernama sama; Warga dan Petugas Polres 403; tanpa token 401 | Lulus |
| UJ-06.14 | Web | FR-010 | UC | Admin Polres dan Admin Polsek membuka Dasbor | Tujuh garis batas dan tujuh label nama; lapisan dapat disembunyikan dan ditampilkan lagi; klik Nanga Taman menampilkan "Kecamatan Nanga Taman / Polsek Nanga Taman"; Admin Polsek Sekadau Hilir melihat satu wilayah ditonjolkan (61.09.01) | Lulus |

**Ringkasan:** 2 dari 2 kasus uji baru lulus pada putaran pertama. Seluruh rangkaian pada basis data uji baru: **137/137 lulus**.

**Catatan:** ubin citra satelit tidak termuat di lingkungan uji (akses jaringan ke peladen ubin dibatasi); garis batas, label, dan penanda tetap tampil.



## Uji 2026-12-02 (amandemen pembaruan langsung lewat SSE)

| Kode | Lapis | Acuan | Teknik | Masukan | Hasil yang diharapkan | Status |
|---|---|---|---|---|---|---|
| UJ-06.15 | API | FR-011 | EP | Aliran Admin Polres dan Admin Polsek Sekadau Hilir terbuka; cek lapangan dan verifikasi Kejadian di Sekadau Hilir; laporan dan verifikasi di Nanga Mahap | Kedua admin menerima `incident-updated` untuk Sekadau Hilir dengan data `{ incidentId, reportId }`; Kejadian Nanga Mahap hanya diterima Admin Polres | Lulus |
| UJ-06.16 | API | FR-012 | UC | Aliran terbuka; laporan baru; cek lapangan oleh Admin Polres; Admin Polsek menandai Notifikasi dibaca | `notification { unread }` saat tersambung; bertambah 1 setelah Notifikasi tersimpan hanya untuk penerimanya (Admin Polres tidak menerima untuk cek lapangan); berkurang 1 setelah dibaca | Lulus |
| UJ-06.17 | API | FR-013 | BVA | Aliran dibiarkan tanpa peristiwa; tanpa token; token Warga | Denyut tiba ≤ 16 detik; tajuk `text/event-stream`, `no-transform`, `X-Accel-Buffering: no`; 401; 403 | Lulus |
| UJ-06.18 | Web | FR-014 | UC | Admin Polres membuka Detail Laporan Diterima, laporan diverifikasi dari sesi lain; laporan baru masuk; Halaman Notifikasi terbuka saat laporan baru masuk | Status menjadi Laporan Diverifikasi dan Riwayat Status bertambah; angka Notifikasi di menu samping naik; butir baru muncul di atas daftar Notifikasi; semua tanpa memuat ulang halaman | Lulus |

**Ringkasan:** UJ-06.15–06.18 lulus (UJ-06.15/06.16 sempat gagal di putaran pertama karena kesalahan skrip uji: kode 201 untuk cek lapangan dan urutan peristiwa Notifikasi laporan baru; kode aplikasi tidak berubah). Seluruh rangkaian: **151/151 lulus**.

**Uji manual sambung ulang:** API dimatikan saat Dasbor terbuka → penanda menjadi "Menghubungkan…"; API dinyalakan lagi → penanda kembali "Terhubung langsung" dan data dimuat ulang.


## Uji 2026-12-02 b (cadangan tarik berkala)

| Kode | Lapis | Acuan | Teknik | Masukan | Hasil yang diharapkan | Status |
|---|---|---|---|---|---|---|
| UJ-06.19 | API | FR-015 | EP | `GET /api/stream/poll` oleh Admin Polsek dan Admin Polres setelah laporan di Sekadau Hilir dan Nanga Mahap serta verifikasi; `after` terakhir; `after` di masa depan; tanpa token; Warga | Admin Polsek hanya `report-created` dan `incident-updated` Kejadian wilayahnya dengan `seq` naik; Admin Polres juga Nanga Mahap; kosong setelah `seq` terakhir; `reset: true`; 401; 403 | Lulus |
| UJ-06.20 | Web | FR-016 | UC | Aliran `/stream` tidak pernah dijawab (meniru quick tunnel); Detail Laporan terbuka lalu laporan diverifikasi; Dasbor terbuka lalu laporan lain diverifikasi | Penanda "Terhubung langsung" lewat tarik berkala; status di Detail dan baris tabel "Laporan masuk terbaru" berubah menjadi Laporan Diverifikasi tanpa memuat ulang | Lulus |

**Ringkasan:** 2 dari 2 lulus pada putaran pertama. Seluruh rangkaian (termasuk uji dari PR #17): **160/160 lulus**.
