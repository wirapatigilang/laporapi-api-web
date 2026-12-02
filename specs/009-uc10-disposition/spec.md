# Feature Specification: UC-10 Mendisposisikan Laporan dan Menugaskan Petugas Polres

**Feature Branch**: `009-uc10-disposition` (sebelum 30 November 2026: `009-uc10-dispatch`, UC-10 Meneruskan Laporan ke Instansi)

**Created**: 2026-11-25 · **Diubah**: 2026-11-30

**Status**: Putaran ulang 2026-11-30 lolos Requirements Review, Preliminary Design Review, Critical Design Review, dan Black Box Testing

**Input**: Requirement aplikasi mobile v0.7 (BR-06, BR-10, BR-11, FR-18b, FR-19, FR-20, FR-24, P-04, P-09), BPMN to-be lane Admin Polres ("Broadcast disposisi ke seluruh instansi", "Menugaskan Petugas Polres [Assigned]"), teks UC-10 versi 5 sebagai dasar, domain model (Instansi, Disposisi, Penugasan, Laporan, Kejadian, Riwayat Status, Notifikasi).

**Use case ICONIX**: UC-10 · **Aktor utama**: Admin Polres · **Lapis**: web (Halaman Detail Laporan, Dialog Disposisi) dan API (daftar tugas Android)

## Teks use case (sumber, versi 2026-11-30)

**Prasyarat:** Laporan berstatus Laporan Diverifikasi (UC-07). **Hasil akhir:** Kejadian didisposisikan ke seluruh Instansi (termasuk personel Polsek wilayah), satu Petugas Polres ditugaskan, dan status menjadi Petugas Ditugaskan.

Basic course:
1. Admin Polres menekan tombol Disposisi pada Halaman Detail Laporan.
2. Sistem menampilkan Dialog Disposisi berisi daftar seluruh Instansi penerima (tidak dipilih satu per satu) dan pilihan Petugas Polres aktif beserta jumlah tugas aktifnya.
3. Admin Polres memilih satu Petugas Polres, boleh menulis catatan, lalu menekan "Ya, disposisikan".
4. Sistem menyimpan Disposisi untuk seluruh Instansi, menyimpan Penugasan Petugas Polres, mencatat kegiatan "Disposisi dikirim ke seluruh instansi", dan mengubah status Kejadian (laporan utama dan laporan ganda) menjadi Petugas Ditugaskan.
5. Sistem mengirim Notifikasi kepada Warga pelapor, Petugas Polres yang ditugaskan ("Penugasan baru"), seluruh Petugas Instansi termasuk personel Polsek wilayah ("Disposisi laporan"), dan Admin Polsek.
6. Sistem menampilkan Petugas Polres dan daftar Instansi penerima di Halaman Detail Laporan. Petugas melihat Kejadian di daftar tugasnya; hanya Petugas Polres yang boleh mengubah status.

Alternate course:
- **3a.** Petugas Polres tidak dipilih: pesan "Pilih Petugas Polres yang ditugaskan", dialog tetap terbuka.
- **3b.** Yang dipilih bukan Petugas Polres aktif: ditolak.
- **4a.** Laporan bukan Laporan Diverifikasi (Diterima, sudah Ditugaskan, Ditolak): ditolak, status tetap; disposisi hanya sekali.
- **Kapan saja.** Selain Admin Polres: tidak diizinkan.

## Clarifications

### Session 2026-11-30 (penyelarasan mobile v0.7 dan BPMN)

- Q: Instansi dipilih atau broadcast? → A: Broadcast ke seluruh Instansi (BR-11, BPMN). Masukan dosen 25 Nov ("Pilih Semua") tidak dipakai lagi karena semua instansi selalu menerima; dialog menampilkan daftar Instansi penerima sebagai informasi. **Perlu dikonfirmasi ke dosen pembimbing.**
- Q: Berapa Petugas Polres per Kejadian? → A: Satu (asumsi P-09). Indeks unik parsial `assignments (incident_id) WHERE kind = 'POLICE_OFFICER'`.
- Q: Apakah Assigned diberikan saat disposisi? → A: Ya, disposisi dan penugasan dalam satu aksi (BPMN: dua tugas berurutan oleh aktor yang sama tanpa gerbang).
- Q: Apakah personel Polsek menerima disposisi? → A: Ya, sebagai bagian dari Petugas Instansi (FR-18b); `dispositionRecipients` = Petugas Instansi semua Instansi + personel Polsek wilayah Kejadian.
- Q: Daftar tugas Android? → A: `GET /api/assignments` untuk `POLICE_OFFICER` dan `AGENCY_OFFICER`, tiap butir punya `source` (`POLICE_OFFICER` / `SECTOR_PERSONNEL` / `DISPOSITION`), `priority`, `status`, `canUpdateStatus` (hanya Petugas Polres yang ditugaskan, bukan status akhir) (FR-20, FR-22, FR-24).
- Q: Konfirmasi tugas dan keberangkatan instansi (putaran pertama UC-11)? → A: Dihapus (BR-18).
- Q: Penanda 60 menit "belum direspons"? → A: Dihapus karena konfirmasi instansi tidak ada lagi.
- Q: Endpoint? → A: `GET /api/agencies`, `GET /api/police-officers`, `POST /api/reports/:id/disposition {policeOfficerId, note?}` (201). Endpoint `/dispatches` dihapus.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin mendisposisikan dan menugaskan Petugas Polres (Priority: P1)

**Acceptance Scenarios**:
1. **Given** Laporan Diverifikasi, **When** Admin Polres memilih Petugas Polres dan mengonfirmasi, **Then** Disposisi tersimpan untuk seluruh Instansi, status Petugas Ditugaskan, Notifikasi ke Warga, Petugas Polres, Petugas Instansi, personel Polsek, dan Admin Polsek. (UJ-10.01)
2. **Given** disposisi tersimpan, **When** petugas membuka daftar tugas, **Then** Petugas Polres melihat penugasan dengan `canUpdateStatus = true`; Petugas Instansi dan personel Polsek melihat disposisi tanpa tindakan status. (UJ-10.02)
3. **Given** Kejadian dengan laporan ganda, **When** didisposisikan dari laporan ganda, **Then** laporan ganda ikut Petugas Ditugaskan dan Disposisi disimpan pada laporan utama. (UJ-10.06)

### User Story 2 - Disposisi yang ditolak (Priority: P1) — 3a, 3b, 4a, kapan saja

**Acceptance Scenarios**:
1. **Given** dialog terbuka, **When** Petugas Polres tidak dipilih, **Then** pesan di dialog dan status tetap. (UJ-10.03)
2. **Given** yang dipilih Petugas Instansi atau akun nonaktif, **When** dikirim, **Then** 422. (UJ-10.04)
3. **Given** Laporan Diterima, Petugas Ditugaskan, atau Ditolak, **When** didisposisikan, **Then** 409. (UJ-10.05)
4. **Given** Admin Polsek, Petugas Instansi, atau Petugas Polres, **When** mendisposisikan, **Then** 403. (UJ-10.07)

## Requirements *(mandatory)*

### Functional Requirements
- **FR-001** (BR-11): `POST /api/reports/:id/disposition` MUST menyimpan Disposisi ke seluruh Instansi, Penugasan satu Petugas Polres aktif, kegiatan `DISPOSITION_SENT`, dan status `ASSIGNED` untuk seluruh Kejadian.
- **FR-002** (FR-18b, FR-19): Notifikasi MUST dikirim ke Warga, Petugas Polres, seluruh Petugas Instansi (termasuk personel Polsek wilayah), dan Admin Polsek.
- **FR-003** (BR-05): Hanya Laporan Diverifikasi; selain itu 409 `INVALID_STATUS`.
- **FR-004** (FR-20, FR-22, FR-24): `GET /api/assignments` MUST mengembalikan Kejadian yang ditugaskan atau didisposisikan kepada petugas, dengan `canUpdateStatus` hanya untuk Petugas Polres yang ditugaskan.
- **FR-005** (FR-15 mobile, BR-14): Detail Warga MUST memuat `handlingOfficer {name}` dan `handlingAgencies [{name}]` tanpa posisi petugas.
- **FR-006** (masukan dosen 25 Nov): Disposisi memakai dialog konfirmasi yang jelas.

## Success Criteria *(mandatory)*
- **SC-001**: UJ-10.01–UJ-10.07 lulus.
- **SC-002**: Seluruh uji fitur lain tetap lulus (regresi).



## Amandemen 2026-12-02 (permintaan tim mobile)

Sumber: dokumen "Permintaan Tim Mobile ke Tim Web" (2 Desember 2026, pengecekan kode commit `0731d2f` oleh tim Android).

- `GET /api/assignments`: `assignedAt` adalah waktu **paling awal** dari penugasan (Petugas Polres atau personel Polsek) dan disposisi untuk petugas itu. Sebelumnya waktu penugasan didahulukan walaupun disposisi lebih awal.
- Penerima Notifikasi disposisi tetap: seluruh Petugas Instansi termasuk personel Polsek wilayah Kejadian (FR-002, sudah sesuai permintaan butir 6).
- Skenario tambahan US1-3: **Given** personel Polsek ditugaskan sebelum verifikasi lalu Kejadian didisposisikan, **When** daftar tugas diminta, **Then** `assignedAt` personel = waktu penugasan, Petugas Polres = waktu disposisi, Petugas Instansi ≥ waktu disposisi.

Kasus uji baru: UJ-10.08.
