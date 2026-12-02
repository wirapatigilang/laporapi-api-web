# Feature Specification: UC-06 Melihat Daftar dan Peta Laporan

**Feature Branch**: `004-uc06-dashboard-map`

**Created**: 2026-11-25

**Status**: Lolos Requirements Review, Preliminary Design Review, dan Critical Design Review (2026-11-25)

**Input**: Teks UC-06 dari `use-case-sementara.md` versi 5, FR-17–FR-20, NFR-01, NFR-03, NFR-10, aturan bisnis AB-04, AB-17, AB-18, domain model (Kejadian, Laporan, Riwayat Status, Pengguna, Titik Panas).

**Use case ICONIX**: UC-06 · **Aktor utama**: Admin Polres, Operator Polsek · **Lapis**: web (Dasbor Laporan, Halaman Detail Laporan) dan API

## Teks use case (sumber)

**Prasyarat:** Pengguna sudah masuk ke aplikasi web. **Hasil akhir:** Pengguna melihat Laporan yang menjadi kewenangannya dalam bentuk daftar dan peta.

Basic course:
1. Admin Polres membuka Dasbor Laporan.
2. Sistem menampilkan daftar Kejadian beserta laporan utamanya (nomor laporan, waktu, kecamatan, status, jumlah laporan ganda) dan menampilkan titik setiap Kejadian pada peta Kabupaten Sekadau, dengan warna penanda sesuai status.
3. Admin Polres menyaring berdasarkan status, kecamatan/Polsek, atau rentang tanggal. Sistem memperbarui daftar dan peta.
4. Admin Polres memilih satu Laporan dari daftar atau dari peta. Sistem membuka Halaman Detail Laporan berisi foto, koordinat, akurasi GPS, koordinat foto (EXIF) beserta tanda selisih lokasi bila ada, waktu lapor, keterangan, identitas Warga, daftar laporan ganda, dan Riwayat Status, serta jumlah titik panas NASA FIRMS di sekitar lokasi dan jarak titik panas terdekat sebagai petunjuk. Bila layanan FIRMS tidak dapat dihubungi, halaman tetap tampil dengan keterangan data titik panas tidak tersedia.

Alternate course:
- **1a.** Operator Polsek membuka Dasbor Laporan: hanya Laporan dengan Polsek wilayah milik Operator tersebut.
- **2a.** Ada Laporan baru masuk saat dasbor terbuka: ditambahkan ke atas daftar dan peta dengan penanda "baru" tanpa memuat ulang halaman.
- **2b.** Tidak ada Laporan sesuai saringan: "Tidak ada laporan".
- **4a.** Operator Polsek membuka Detail Laporan: nomor HP Warga ditampilkan lengkap.

## Clarifications

### Session 2026-11-25

- Q: Titik panas dicari dalam radius dan rentang waktu berapa (FR-20 masih [SESUAIKAN])? → A: Kotak pencarian 5 km di sekeliling lokasi Laporan, lalu hanya titik yang jaraknya ≤ 5 km (Haversine) yang dihitung. Rentang waktu: `day_range=2` pada API FIRMS (hari ini dan kemarin, UTC), dari sumber MODIS_NRT, VIIRS_SNPP_NRT, dan VIIRS_NOAA20_NRT. *(keputusan kerja, perlu dikonfirmasi Gilang)*
- Q: Kapan data titik panas dianggap "tidak tersedia"? → A: Bila kunci FIRMS tidak diatur, layanan tidak menjawab dalam 5 detik, atau salah satu sumber menjawab galat. Detail tetap 200 dengan `hotspots.available = false` dan keterangan "Data titik panas tidak tersedia".
- Q: Rentang tanggal disaring menurut waktu apa? → A: Waktu lapor laporan utama, dibaca dalam zona WIB (tanggal awal 00.00 sampai tanggal akhir 23.59 WIB).
- Q: Apakah Petugas Instansi memakai dasbor yang sama? → A: Ya (UC-02 langkah 5), tetapi hanya Laporan yang diteruskan ke Instansinya. Penerusan baru ada di UC-10, jadi sampai iterasi 9 daftar Petugas Instansi kosong; cakupannya diuji di UC-11 (UJ-11.10).
- Q: Siapa yang boleh melihat nomor HP Warga? → A: Admin Polres dan Operator Polsek (NFR-03, AB-17). Petugas Instansi hanya melihat nama Warga.
- Q: Bagaimana foto ditampilkan bila token disimpan di cookie server? → A: Foto diambil lewat `GET /api/reports/:id/photo` dengan hak akses yang sama dengan detail; aplikasi web meneruskannya lewat servernya sendiri.
- Q: Bagaimana siaran Laporan baru dikirim? → A: *Server-Sent Events* `GET /api/stream`, dengan cakupan sama seperti daftar (Operator hanya menerima Laporan wilayahnya). Aplikasi web meneruskan aliran ini lewat servernya agar token tetap di cookie `httpOnly`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin melihat semua Kejadian di daftar dan peta (Priority: P1)

**Independent Test**: Masuk sebagai Admin, buka Dasbor Laporan, cocokkan baris daftar dan penanda peta dengan Kejadian di basis data uji.

**Acceptance Scenarios**:
1. **Given** ada beberapa Kejadian berbagai status, satu di antaranya punya laporan ganda, **When** Admin membuka Dasbor Laporan, **Then** setiap Kejadian tampil sebagai satu baris (nomor laporan utama, waktu, kecamatan, status, jumlah laporan ganda) dan satu penanda peta berwarna sesuai status.
2. **Given** dasbor terbuka, **When** Admin memilih saringan status, kecamatan atau Polsek, dan rentang tanggal, **Then** daftar dan peta hanya memuat Kejadian yang sesuai.
3. **Given** saringan tidak cocok dengan Kejadian mana pun, **When** saringan diterapkan, **Then** tampil "Tidak ada laporan".

### User Story 2 - Operator Polsek hanya melihat wilayahnya (Priority: P1) — 1a, 4a

**Acceptance Scenarios**:
1. **Given** ada Laporan di wilayah Polsek Sekadau Hilir dan di wilayah lain, **When** Operator Polsek Sekadau Hilir membuka dasbor (atau `GET /api/incidents`), **Then** hanya Laporan wilayahnya yang tampil.
2. **Given** Laporan di wilayahnya, **When** Operator membuka detail, **Then** nomor HP Warga tampil utuh.
3. **Given** Laporan di luar wilayahnya, **When** Operator meminta `GET /api/reports/:id`, **Then** 403.

### User Story 3 - Laporan baru muncul tanpa memuat ulang (Priority: P2) — 2a

**Acceptance Scenarios**:
1. **Given** Admin membuka dasbor, **When** Warga mengirim Laporan baru, **Then** Laporan muncul di atas daftar dan di peta dengan penanda "baru" tanpa memuat ulang halaman.

### User Story 4 - Detail Laporan dan petunjuk titik panas (Priority: P1) — langkah 4

**Acceptance Scenarios**:
1. **Given** Laporan bertanda selisih lokasi foto dan punya laporan ganda, **When** Admin membuka detail, **Then** tampil foto, koordinat, akurasi GPS, koordinat EXIF dengan tanda selisih dan jaraknya, waktu lapor, keterangan, nama dan nomor HP Warga, daftar laporan ganda, dan Riwayat Status.
2. **Given** layanan FIRMS (tiruan) mengembalikan satu titik panas 800 m dari Laporan, **When** detail dibuka, **Then** tampil jumlah titik panas 1 dan jarak terdekat sekitar 800 m sebagai petunjuk.
3. **Given** layanan FIRMS tidak dapat dihubungi, **When** detail dibuka, **Then** detail tetap tampil dengan keterangan "Data titik panas tidak tersedia".

### Edge Cases
- Laporan tanpa koordinat foto menampilkan "Koordinat foto tidak tersedia".
- Kejadian yang tiketnya ditutup (ditolak/selesai) tetap tampil dan dapat disaring menurut status.
- Titik panas di luar radius 5 km tidak dihitung walaupun berada di dalam kotak pencarian.
- Laporan "Polsek belum ditentukan" hanya tampil untuk Admin Polres.

## Requirements *(mandatory)*

### Functional Requirements
- **FR-001** (FR-17): `GET /api/incidents` MUST mengembalikan Kejadian beserta laporan utama, status, koordinat, dan jumlah laporan ganda, dengan saringan `status`, `districtId`, `policeSectorId`, `from`, `to`.
- **FR-002** (FR-17, NFR-01): Cakupan data MUST mengikuti peran: Admin Polres semua, Operator Polsek hanya Polsek-nya, Petugas Instansi hanya Laporan yang diteruskan ke Instansinya, Warga ditolak 403.
- **FR-003** (FR-18): Sistem MUST menyiarkan Laporan baru lewat `GET /api/stream` (SSE) kepada pengguna yang cakupannya memuat Laporan tersebut, dan dasbor MUST menambahkannya dengan penanda "baru".
- **FR-004** (FR-19): `GET /api/reports/:id` MUST mengembalikan detail lengkap langkah 4 untuk pengguna yang berhak, dan 403 untuk yang tidak.
- **FR-005** (NFR-03): Nomor HP Warga MUST hanya disertakan untuk Admin Polres dan Operator Polsek.
- **FR-006** (FR-20, AB-04): Detail MUST memuat jumlah titik panas dalam radius 5 km dan jarak terdekat, tanpa mengubah status.
- **FR-007** (NFR-10): Kegagalan layanan FIRMS MUST tidak menggagalkan detail; detail memuat keterangan "Data titik panas tidak tersedia".
- **FR-008**: Dasbor MUST menampilkan peta Leaflet dengan peta dasar citra satelit (Esri World Imagery, dengan label wilayah; pilihan Jalan memakai OpenStreetMap) dan warna penanda per status, serta "Tidak ada laporan" bila daftar kosong.

### Key Entities
- **Incident**, **Report**, **StatusHistory**, **User**: sudah ada sejak iterasi 3.
- **Hotspot (Titik Panas)**: data luar FIRMS, tidak disimpan: koordinat, waktu deteksi, satelit, tingkat kepercayaan.

## Success Criteria *(mandatory)*
- **SC-001**: Kasus uji UJ-06.01–UJ-06.10 lulus.
- **SC-002**: Uji UC-01, UC-02, dan UC-04 tetap lulus (regresi).

## Assumptions
- Kunci FIRMS (`FIRMS_MAP_KEY`) diatur di lingkungan produksi; pengujian memakai layanan FIRMS tiruan.
- Peta dasar citra satelit Esri World Imagery (dan OpenStreetMap untuk pilihan Jalan) dimuat dari peladen ubin oleh peramban pengguna.

## Amandemen 2026-11-25 (masukan dosen pembimbing)

- Peta dasar diganti dari OpenStreetMap biasa menjadi **citra satelit** agar tutupan lahan (hutan, sawah, kebun, permukiman) terlihat di sekitar titik laporan. Label nama tempat dan batas wilayah ditumpuk di atas citra. Kontrol lapisan di pojok kanan atas memungkinkan beralih ke tampilan Jalan (OpenStreetMap). Berlaku untuk peta Dasbor dan peta Detail Laporan karena keduanya memakai komponen peta yang sama.


## Amandemen 2026-11-30 (requirement mobile v0.7 + BPMN to-be)

Sumber: requirement aplikasi mobile v0.7 (Requirements Tahap 0–1A), kebutuhan API mobile, BPMN to-be, constitution v2.0.0.

- Dasbor web hanya untuk Admin Polres (semua Kejadian) dan Admin Polsek (wilayahnya). Petugas Instansi dan Petugas Polres melihat Kejadian lewat `GET /api/assignments` di aplikasi Android (UC-10).
- Daftar Kejadian memuat `priority`, `priorityLabel`, `sectorPersonnelDeployed`; Dasbor menampilkan tanda Darurat / Tidak Darurat / personel Polsek dikerahkan (UC-09). Tanda "Polsek sudah siaga" dan "belum direspons" dihapus.
- Statistik: jumlah kejadian Darurat, "Selesai dan ditutup", dan "N menunggu konfirmasi Warga".
- Status Laporan Ditutup (`CLOSED`) punya label, warna peta (#495057), dan pilihan saringan sendiri.
- Peta dasar citra satelit (masukan dosen 25 Nov; constitution IV v2.0.0).
- Nomor HP Warga tampil untuk Admin Polres, Admin Polsek, dan Petugas Polres (NFR-09 mobile).

Kasus uji yang berubah: UJ-06.04 dan UJ-06.07 (Admin Polsek), UJ-06.10 (Admin Polsek di luar wilayah).


## Amandemen 2026-12-01 (batas Kecamatan di peta)

Sumber: permintaan Gilang 1 Desember 2026, setelah keputusan bahwa Polsek ditentukan otomatis dari Kecamatan (satu Kecamatan satu Polsek).

- **FR-009**: `GET /api/districts/boundaries` MUST mengembalikan batas tujuh Kecamatan sebagai GeoJSON `FeatureCollection` (properti `id`, `code`, `name`, `policeSector`), disederhanakan untuk tampilan; hanya Admin Polres dan Admin Polsek (peran lain 403). Uji titik di dalam poligon saat laporan masuk tetap memakai poligon asli.
- **FR-010**: Peta Dasbor dan peta Detail Laporan MUST menampilkan garis batas dan nama setiap Kecamatan di atas citra satelit, di bawah penanda laporan. Klik pada wilayah menampilkan nama Kecamatan dan Polsek wilayahnya. Lapisan "Batas kecamatan" dapat disembunyikan lewat kontrol lapisan. Bagi Admin Polsek, wilayah Polseknya ditonjolkan (garis dan arsiran oranye); di Detail Laporan yang ditonjolkan adalah wilayah Polsek laporan tersebut.
- Bila batas gagal dimuat, peta tetap tampil tanpa lapisan batas.

Kasus uji baru: UJ-06.13 (API batas Kecamatan dan hak akses), UJ-06.14 (lapisan batas di peta Dasbor).



## Amandemen 2026-12-02 (pembaruan langsung lewat Server-Sent Events)

Sumber: permintaan Gilang 2 Desember 2026 ("jika ada update dari database, user tidak perlu merefresh", memakai Server-Sent Events). Push FCM untuk Android (UC-05 amandemen 2026-12-02) tidak berubah.

### Clarifications

- Q: Halaman web mana yang diperbarui tanpa memuat ulang? → A: Dasbor Laporan (daftar, peta, kartu ringkasan), Halaman Detail Laporan (status, prioritas, penugasan, disposisi, Riwayat Status, laporan ganda), Halaman Notifikasi (daftar), dan jumlah Notifikasi belum dibaca di menu samping semua halaman serta lonceng Dasbor.
- Q: Lewat apa? → A: Satu aliran `GET /api/stream` (SSE) per tab peramban, dengan autentikasi dan cakupan yang sama seperti sebelumnya (hanya `ADMIN` dan `SECTOR_ADMIN`). Aplikasi web meneruskannya lewat `GET /stream` di servernya agar token tetap di cookie `httpOnly`. Penerus lama `/dashboard/stream` tetap ada.
- Q: Peristiwa apa saja? → A: `report-created` dan `incident-updated` (data `{ incidentId, reportId }`, `reportId` = laporan utama) kini dikirim setelah **setiap** perubahan yang tersimpan pada Kejadian, termasuk permintaan cek lapangan (UC-07 1a) yang menambah Riwayat Status. Peristiwa baru `notification` (data `{ unread }`) hanya untuk pemilik akun: dikirim sekali saat aliran terbuka, setiap kali Notifikasi baru untuknya tersimpan (setelah transaksinya selesai), dan setiap kali ia menandai Notifikasi sudah dibaca.
- Q: Penyaringan per peran/wilayah? → A: `report-created`/`incident-updated` untuk `ADMIN` semua Kejadian; untuk `SECTOR_ADMIN` hanya Kejadian yang Polseknya sama dengan Polsek akun. `notification` hanya ke penerima Notifikasi itu sendiri.
- Q: Koneksi lewat tunnel Cloudflare atau proxy? → A: Server mengirim baris komentar denyut setiap 15 detik dan `retry: 3000`; jawaban memakai `Cache-Control: no-cache, no-transform` dan `X-Accel-Buffering: no` agar tidak ditahan proxy.
- Q: Bila koneksi putus? → A: Klien menyambung ulang otomatis. Bila peramban berhenti mencoba (mis. server sempat menjawab galat), klien membuka koneksi baru dengan jeda bertahap 2, 4, 8 … paling lama 30 detik, dan saat tersambung kembali halaman memuat ulang datanya sekali agar perubahan selama terputus tidak terlewat. Penanda "Terhubung langsung"/"Menghubungkan…" tampil di Dasbor dan Detail Laporan.
- Q: Tindakan yang sedang diisi Admin (mis. formulir penolakan) hilang saat halaman diperbarui? → A: Tidak; pembaruan hanya memuat ulang data halaman, isian formulir dan modal yang terbuka tetap.

### Acceptance Scenarios tambahan

- **US5-1** **Given** Admin Polres membuka Detail Laporan berstatus Laporan Diterima, **When** laporan itu diverifikasi dari sesi lain, **Then** status di halaman menjadi Laporan Diverifikasi dan Riwayat Status bertambah tanpa memuat ulang.
- **US5-2** **Given** Admin Polres membuka Dasbor, **When** Notifikasi baru untuknya tersimpan, **Then** jumlah belum dibaca di menu samping bertambah tanpa memuat ulang; di Halaman Notifikasi butir baru muncul di atas.
- **US5-3** **Given** aliran `GET /api/stream` terbuka untuk Admin Polsek Sekadau Hilir, **When** ada perubahan pada Kejadian di wilayah Polsek lain, **Then** ia tidak menerima peristiwa itu; perubahan di wilayahnya diterima. Notifikasi milik akun lain tidak pernah diterima.
- **US5-4** **Given** aliran terbuka, **When** tidak ada peristiwa, **Then** denyut tetap dikirim paling lama tiap 15 detik.

### Functional Requirements tambahan

- **FR-011**: `GET /api/stream` MUST mengirim `incident-updated` setelah setiap perubahan tersimpan pada Kejadian (status, prioritas, penugasan, disposisi, Riwayat Status, laporan ganda), disaring menurut cakupan FR-003.
- **FR-012**: `GET /api/stream` MUST mengirim `notification { unread }` ke pemilik akun saat aliran terbuka, setelah Notifikasi barunya tersimpan, dan setelah ia menandai Notifikasi dibaca; tidak pernah ke akun lain.
- **FR-013**: Aliran MUST mengirim denyut paling lama tiap 15 detik dan tajuk yang mencegah penyanggaan proxy.
- **FR-014**: Aplikasi web MUST memperbarui Dasbor, Detail Laporan, Halaman Notifikasi, dan jumlah Notifikasi belum dibaca tanpa memuat ulang, dan MUST menyambung ulang otomatis dengan jeda bertahap.

Kasus uji baru: UJ-06.15–UJ-06.18. **SC-005**: UJ-06.15–UJ-06.18 lulus dan seluruh rangkaian tetap lulus.


## Amandemen 2026-12-02 b (cadangan saat SSE tidak sampai)

Sumber: Gilang 2 Desember 2026, web di VPS diakses lewat *quick tunnel* `trycloudflare.com` dan halaman masih harus dimuat ulang. Dokumentasi Cloudflare menyatakan *Quick Tunnels do not support Server-Sent Events (SSE)*.

### Clarifications

- Q: Bagaimana web tetap diperbarui bila jaringan (mis. quick tunnel) menahan SSE? → A: Klien memeriksa aliran: bila dalam 10 detik setelah dibuka tidak ada satu pun peristiwa (aliran selalu mengirim `notification` segera dan `ping` tiap 15 detik), klien menutup SSE dan beralih ke tarik berkala `GET /api/stream/poll?after=<seq>` tiap 5 detik selama halaman terbuka. Hasilnya diperlakukan sama dengan peristiwa SSE.
- Q: Isi `GET /api/stream/poll`? → A: `{ seq, unread, events: [{ seq, event, data }] }`: peristiwa Kejadian dalam cakupan pengguna dengan nomor urut lebih besar dari `after` (disimpan di memori, 500 terakhir), jumlah Notifikasi belum dibaca, dan nomor urut terakhir. Bila `after` lebih besar dari `seq` (API dimulai ulang) atau peristiwa yang diminta sudah terbuang, `reset: true` dan klien memuat ulang datanya sekali. Hak akses dan cakupan sama dengan `GET /api/stream`.
- Q: Denyut? → A: Selain baris komentar, denyut kini juga peristiwa `ping` (data `{}`) agar terlihat oleh `EventSource`.

### Acceptance Scenarios tambahan

- **US6-1** **Given** Admin Polsek memanggil `GET /api/stream/poll?after=<seq>`, **When** ada perubahan pada Kejadian di wilayahnya dan di wilayah Polsek lain, **Then** hanya Kejadian wilayahnya yang dikembalikan, dengan `seq` naik dan `unread` sesuai; `after` di masa depan memberi `reset: true`; tanpa sesi 401, Warga 403.
- **US6-2** **Given** aliran SSE tidak menyampaikan apa pun ke peramban, **When** Detail Laporan terbuka dan laporan diverifikasi dari sesi lain, **Then** status di halaman tetap berubah tanpa memuat ulang (lewat tarik berkala).

### Functional Requirements tambahan

- **FR-015**: `GET /api/stream/poll` MUST mengembalikan peristiwa dalam cakupan pengguna setelah `after`, `unread`, dan `seq` seperti di atas.
- **FR-016**: Aplikasi web MUST beralih ke tarik berkala bila SSE tidak menyampaikan peristiwa dalam 10 detik.

Kasus uji baru: UJ-06.19–UJ-06.20.
