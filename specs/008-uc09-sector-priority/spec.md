# Feature Specification: UC-09 Menetapkan Prioritas dan Mengerahkan Personel Polsek

**Feature Branch**: `008-uc09-sector-priority` (sebelum 30 November 2026: `008-uc09-sector-standby`, UC-09 Menyiagakan Personel Polsek)

**Created**: 2026-11-25 · **Diubah**: 2026-11-30

**Status**: Putaran ulang 2026-11-30 lolos Requirements Review, Preliminary Design Review, Critical Design Review, dan Black Box Testing

**Input**: Requirement aplikasi mobile v0.7 (BR-03, BR-08, BR-10, FR-18, P-03, P-12), BPMN to-be lane Admin Polsek ("Mengecek kondisi darurat", gerbang Darurat/Tidak Darurat, "Menugaskan personel Polsek ke lokasi", "Menarik personel"), teks UC-09 versi 5 sebagai dasar, domain model (Kejadian, Penugasan, Pengguna, Riwayat Status, Notifikasi).

**Use case ICONIX**: UC-09 · **Aktor utama**: Admin Polsek (sebelumnya Operator Polsek) · **Lapis**: web (Daftar Notifikasi, Halaman Detail Laporan, Dasbor Laporan) dan API

## Teks use case (sumber, versi 2026-11-30)

**Prasyarat:** Admin Polsek menerima Notifikasi Laporan baru di wilayahnya (UC-04 langkah 9). Laporan berstatus Laporan Diterima. **Hasil akhir:** Kejadian memiliki prioritas Darurat atau Tidak Darurat; pada kejadian Darurat personel Polsek sudah dikerahkan ke lokasi sebelum verifikasi Admin Polres. Status Laporan tidak berubah.

Basic course:
1. Admin Polsek membuka Notifikasi, Sistem membuka Halaman Detail Laporan.
2. Admin Polsek mengecek kondisi darurat lalu memilih Darurat atau Tidak Darurat dan boleh menulis catatan.
3. Sistem menampilkan dialog konfirmasi; Admin Polsek menekan "Ya, tetapkan".
4. Sistem menyimpan prioritas pada Kejadian, mencatat kegiatan "Prioritas ditetapkan" di Riwayat Status, dan memberi tahu Admin Polres. Status tetap Laporan Diterima.
5. Bila Darurat, Admin Polsek menekan Tugaskan Personel ke Lokasi, memilih satu atau lebih personel Polsek aktif (tersedia Pilih Semua), lalu mengonfirmasi.
6. Sistem menyimpan Penugasan personel Polsek, mencatat kegiatan "Personel Polsek ditugaskan", dan mengirim Notifikasi penugasan darurat kepada personel terpilih.
7. Sistem menampilkan prioritas dan personel yang dikerahkan di Halaman Detail Laporan dan Dasbor Laporan Admin Polres; Admin Polres melihat prioritas saat memverifikasi.

Alternate course:
- **2a.** Laporan tidak lagi berstatus Laporan Diterima (sudah diverifikasi atau ditolak): tombol prioritas dan penugasan nonaktif; API menolak.
- **2b.** Laporan bukan wilayah Polsek tersebut: ditolak "tidak diizinkan".
- **5a.** Prioritas Tidak Darurat atau belum ditetapkan: tombol Tugaskan Personel nonaktif; API menolak.
- **5b.** Tidak ada personel dipilih, atau personel bukan personel aktif Polsek tersebut: pesan pada dialog, tidak ada Penugasan.
- **8a.** Admin Polres kemudian menolak laporan (UC-08) saat personel masih dikerahkan: Admin Polsek menerima Notifikasi untuk menarik personel, menekan Tarik Personel, mengonfirmasi; Sistem mencatat penarikan dan memberi tahu personel yang ditarik.
- **8b.** Admin Polres memverifikasi laporan: personel Polsek tetap di lokasi dan ikut memadamkan bersama Petugas Polres (UC-10); penugasan tidak berubah.

## Clarifications

### Session 2026-11-30 (penyelarasan mobile v0.7 dan BPMN)

- Q: Apakah prioritas mengubah status? → A: Tidak (BR-08, P-03). Disimpan di `incidents.priority` (`EMERGENCY`/`NON_EMERGENCY`) beserta `priority_set_by` dan `priority_set_at`.
- Q: Kapan prioritas dan penugasan boleh? → A: Hanya saat Laporan Diterima (BPMN: sebelum gerbang verifikasi). Selain itu 409 `NOT_RECEIVED`.
- Q: Bolehkah prioritas diubah? → A: Boleh selama masih Laporan Diterima (mis. Tidak Darurat → Darurat); pemilihan nilai yang sama ditolak di UI (tombol nonaktif).
- Q: Siapa personel Polsek? → A: Akun peran Petugas Instansi (`AGENCY_OFFICER`) dengan `police_sector_id` milik Polsek tersebut (FR-18 mobile menyebut personel Polsek bagian dari Petugas Instansi). Dibuat Admin Polres lewat UC-03.
- Q: Apakah verifikasi Admin Polres harus menunggu prioritas (gerbang paralel BPMN)? → A: Tidak diblokir. Dialog verifikasi menampilkan "Prioritas dari Admin Polsek: …" atau "Admin Polsek belum menetapkan prioritas." Keputusan kerja; perlu dikonfirmasi Gilang.
- Q: Penarikan kapan? → A: Hanya setelah Laporan Ditolak (BR-10); 409 `NOT_REJECTED` bila belum ditolak, 409 `NO_ACTIVE_PERSONNEL` bila tidak ada yang dikerahkan. Penarikan menandai `withdrawn_at` pada semua penugasan personel Polsek aktif.
- Q: Endpoint? → A: `GET /api/sector-personnel`, `POST /api/reports/:id/priority {priority, note?}`, `POST /api/reports/:id/sector-personnel {officerIds[]}` (201), `POST /api/reports/:id/sector-personnel/withdraw {note?}`. Hanya `SECTOR_ADMIN`.
- Q: Kegiatan lama `SECTOR_STANDBY`? → A: Tidak dicatat lagi; tetap ada di enum agar riwayat lama terbaca.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin Polsek menetapkan prioritas (Priority: P1)

**Acceptance Scenarios**:
1. **Given** Laporan Diterima di wilayahnya, **When** Admin Polsek membuka Notifikasi lalu memilih Darurat dengan catatan dan mengonfirmasi, **Then** prioritas Darurat tersimpan, kegiatan "Prioritas ditetapkan" tercatat dengan catatan, status tetap Laporan Diterima, Admin Polres diberi tahu, tanda Darurat tampil di detail dan Dasbor, dan dialog verifikasi Admin Polres memuat "Prioritas dari Admin Polsek: Darurat." (UJ-09.01)
2. **Given** prioritas Tidak Darurat, **When** Admin Polsek membuka detail, **Then** tombol Tugaskan Personel nonaktif dan API menolak penugasan dengan 409. (UJ-09.02)

### User Story 2 - Pengerahan dan penarikan personel Polsek (Priority: P1)

**Acceptance Scenarios**:
1. **Given** prioritas Darurat, **When** Admin Polsek memilih personel (atau Pilih Semua) dan mengonfirmasi, **Then** Penugasan tersimpan, kegiatan tercatat, personel menerima Notifikasi "Penugasan darurat" dan melihat Kejadian di daftar tugasnya. (UJ-09.03)
2. **Given** personel dikerahkan lalu Admin Polres menolak laporan, **When** Admin Polsek menekan Tarik Personel dan mengonfirmasi, **Then** penugasan ditandai ditarik, kegiatan "Personel Polsek ditarik" tercatat, personel menerima Notifikasi penarikan. (UJ-09.04)

### User Story 3 - Batasan status, wilayah, dan isian (Priority: P1) — 2a, 2b, 5a, 5b

**Acceptance Scenarios**:
1. **Given** tabel keputusan status, **When** penarikan sebelum ditolak, atau prioritas/penugasan setelah verifikasi, **Then** 409 dan tombol terkunci. (UJ-09.05)
2. **Given** Polsek lain, Admin Polres, atau petugas, **When** memanggil endpoint, **Then** 403; prioritas tidak dikenal, personel kosong, atau personel Polsek lain → 422. (UJ-09.06)

## Requirements *(mandatory)*

### Functional Requirements
- **FR-001** (BR-08): `POST /api/reports/:id/priority` MUST menyimpan prioritas pada Kejadian dan mencatat `PRIORITY_SET` tanpa mengubah status; Admin Polres diberi Notifikasi.
- **FR-002** (BR-10): `POST /api/reports/:id/sector-personnel` MUST hanya untuk kejadian Darurat berstatus Laporan Diterima, dengan personel aktif Polsek sendiri; mencatat `SECTOR_PERSONNEL_ASSIGNED` dan memberi tahu personel (FR-18a mobile).
- **FR-003** (BR-10): `POST /api/reports/:id/sector-personnel/withdraw` MUST hanya setelah Laporan Ditolak; mencatat `SECTOR_PERSONNEL_WITHDRAWN` dan memberi tahu personel (FR-18c mobile).
- **FR-004** (NFR-01 web): Peran selain Admin Polsek atau Laporan di luar Polseknya MUST mendapat 403.
- **FR-005**: `GET /api/incidents` MUST memuat `priority`, `priorityLabel`, `sectorPersonnelDeployed`; detail MUST memuat `priority {value,label,setAt,setBy}` dan `sectorPersonnel[]`; perubahan disiarkan ke dasbor.
- **FR-006** (masukan dosen 25 Nov): Setiap aksi memakai dialog konfirmasi; dialog personel punya Pilih Semua dan penghitung terpilih.

## Success Criteria *(mandatory)*
- **SC-001**: UJ-09.01–UJ-09.06 lulus.
- **SC-002**: Seluruh uji fitur lain tetap lulus (regresi).



## Amandemen 2026-12-02 (permintaan tim mobile)

Sumber: dokumen "Permintaan Tim Mobile ke Tim Web" (2 Desember 2026, pengecekan kode commit `0731d2f` oleh tim Android).

- Butir 6 diperiksa: Notifikasi penugasan darurat dan penarikan personel dikirim **hanya** kepada personel Polsek yang ditugaskan (yang dipilih Admin Polsek, atau yang belum ditarik). Perilaku ini sudah sesuai; tidak ada perubahan kode. Ditambah kasus uji yang membuktikannya: dua personel Polsek, satu ditugaskan.

Kasus uji baru: UJ-09.07.


## Amandemen 2026-12-02 (b): notifikasi siaga darurat ke personel Polsek

Sumber: permintaan Gilang 2 Desember 2026, "pada saat set darurat, notifikasi di push ke petugas polsek terkait".

### Clarifications

- Q: "Set darurat" itu apa? → A: Admin Polsek menetapkan prioritas **Darurat** lewat `POST /api/reports/:id/priority` `{ priority: "EMERGENCY" }` (langkah 2–4 UC-09). Tafsiran kerja penulis kode, dikonfirmasi Gilang.
- Q: Siapa "petugas Polsek terkait"? → A: Seluruh personel Polsek aktif (Petugas Instansi bersatuan Polsek) dari Polsek wilayah Kejadian. Polsek wilayah ditentukan otomatis dari kecamatan titik GPS laporan (keputusan 1 Desember 2026).
- Q: Kapan dikirim? → A: Saat prioritas berubah menjadi Darurat (dari belum ditetapkan atau dari Tidak Darurat). Menetapkan Darurat lagi pada Kejadian yang sudah Darurat tidak mengirim ulang. Tidak Darurat tidak memberi tahu personel.
- Q: Bagaimana sampai ke HP? → A: Disimpan sebagai Notifikasi biasa sehingga otomatis dikirim lewat push FCM (UC-05 amandemen 2026-12-02). Judul `Siaga darurat: laporan LA-xxxx`, isi menyebut Admin Polsek, catatan (bila ada), dan ajakan bersiap menunggu penugasan.
- Q: Personel yang belum ditugaskan mengetuk notifikasi? → A: Boleh membuka detail Kejadian Darurat di wilayah Polseknya (hanya melihat, tanpa nomor HP pelapor), selama prioritasnya Darurat. *(rekomendasi; menunggu keputusan Gilang)* Kejadian ini tidak masuk `GET /api/assignments` sampai personel ditugaskan atau Kejadian didisposisikan.

### Acceptance Scenarios tambahan

- **US1-3** **Given** Laporan Diterima di wilayah Polsek Sekadau Hilir, **When** Admin Polsek menetapkan Darurat, **Then** seluruh personel aktif Polsek Sekadau Hilir menerima Notifikasi siaga (dan push), personel Polsek lain tidak.
- **US1-4** **Given** Kejadian sudah Darurat, **When** Darurat ditetapkan lagi, **Then** tidak ada Notifikasi siaga baru; **When** Tidak Darurat ditetapkan, **Then** personel tidak diberi tahu.
- **US1-5** **Given** personel Polsek wilayah belum ditugaskan, **When** membuka detail Kejadian Darurat, **Then** 200; Kejadian Tidak Darurat yang belum didisposisikan 403.

### Functional Requirements tambahan

- **FR-007**: Saat prioritas Kejadian berubah menjadi Darurat, Sistem MUST menyimpan Notifikasi siaga untuk seluruh personel Polsek aktif wilayah Kejadian (sehingga terkirim lewat push FCM).
- **FR-008**: Personel Polsek wilayah MUST dapat melihat detail Kejadian Darurat walau belum ditugaskan.

Kasus uji baru: UJ-09.08–UJ-09.10.
