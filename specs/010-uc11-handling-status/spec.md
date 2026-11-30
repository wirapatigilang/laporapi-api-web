# Feature Specification: UC-11 Memulai Penanganan

**Feature Branch**: `010-uc11-handling-status`

**Created**: 2026-11-25 · **Diubah**: 2026-11-30 (sebelumnya "Memperbarui Status Penanganan" oleh Petugas Instansi dan Operator Polsek)

**Status**: Putaran ulang 2026-11-30 lolos Requirements Review, Preliminary Design Review, Critical Design Review, dan Black Box Testing

**Input**: Requirement aplikasi mobile v0.7 (BR-05, BR-06, BR-14, BR-18, FR-17, FR-21, FR-22, FR-24, P-04), BPMN to-be lane Petugas Polres ("Menuju lokasi", "Mulai memadamkan api [In Progress]"), teks UC-11 versi 5 sebagai dasar, domain model (Penugasan, Laporan, Kejadian, Riwayat Status, Notifikasi).

**Use case ICONIX**: UC-11 · **Aktor utama**: Petugas Polres · **Lapis**: API (tombol di aplikasi Android); web Admin Polres/Admin Polsek hanya menampilkan status dan riwayat.

## Teks use case (sumber, versi 2026-11-30)

**Prasyarat:** Petugas Polres ditugaskan pada Kejadian berstatus Petugas Ditugaskan (UC-10) dan sudah masuk di aplikasi Android. **Hasil akhir:** Status Kejadian menjadi Penanganan Berlangsung, Riwayat Status tercatat, dan Warga, Admin Polres, serta Admin Polsek menerima Notifikasi.

Basic course:
1. Petugas Polres membuka daftar tugas dan memilih Kejadian; Sistem mengembalikan detail beserta tindakan status berikutnya.
2. Petugas Polres tiba di lokasi lalu menekan Mulai Penanganan dan boleh menulis catatan; aplikasi menampilkan dialog konfirmasi.
3. Sistem memeriksa bahwa pengguna adalah Petugas Polres yang ditugaskan pada Kejadian dan status maju satu tahap.
4. Sistem mengubah status laporan utama dan laporan ganda menjadi Penanganan Berlangsung dan mencatat Riwayat Status dengan Petugas Polres sebagai pengubah.
5. Sistem mengirim Notifikasi kepada Warga pelapor (nama Petugas Polres, tanpa posisi) dan kepada Admin Polres serta Admin Polsek wilayah.

Alternate course:
- **3a.** Pengguna bukan Petugas Polres yang ditugaskan (Petugas Polres lain, atau laporan belum ditugaskan kepadanya): "Anda bukan Petugas Polres yang ditugaskan pada laporan ini".
- **3b.** Status bukan Petugas Ditugaskan (melompat atau mundur): "Status hanya boleh maju satu tahap"; aplikasi menampilkan status terbaru.
- **3c.** Petugas Instansi, personel Polsek, Admin Polsek, atau Admin Polres: tidak diizinkan (BR-06, BR-18).

## Clarifications

### Session 2026-11-30 (penyelarasan mobile v0.7 dan BPMN)

- Q: Siapa yang mengubah ke In Progress? → A: Hanya Petugas Polres yang ditugaskan (BR-06, P-04). Konfirmasi terima tugas dan keberangkatan instansi (putaran pertama) dihapus (BR-18).
- Q: Endpoint? → A: `POST /api/reports/:id/status {nextStatus: "IN_PROGRESS", note?}` (endpoint lama dipertahankan, aksesnya diganti ke `POLICE_OFFICER`). Contoh mobile `PATCH /incidents/{id}/status` tidak dipakai. **[SEPAKATI dengan Android]**
- Q: Urutan pemeriksaan? → A: Token (401) → peran `POLICE_OFFICER` (403) → `nextStatus` dikenal (422) → Laporan ada (404) → Petugas Polres yang ditugaskan (403 `NOT_ASSIGNED`) → maju satu tahap (409 `INVALID_TRANSITION`).
- Q: `nextStatus` selain `IN_PROGRESS`/`RESOLVED`? → A: 422 "Petugas Polres hanya mengubah status menjadi Penanganan Berlangsung atau Penanganan Selesai".
- Q: Nilai status huruf kecil (NFR-08 mobile)? → A: API tetap memakai huruf besar (`IN_PROGRESS`) sesuai constitution V; Android memetakan. **[SEPAKATI]**

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Petugas Polres memulai penanganan (Priority: P1)

**Acceptance Scenarios**:
1. **Given** Kejadian Petugas Ditugaskan, **When** Petugas Polres yang ditugaskan mengirim `IN_PROGRESS` dengan catatan, **Then** 200, status Penanganan Berlangsung, riwayat mencatat Petugas Polres dan catatan, Notifikasi ke Warga (menyebut nama, tanpa posisi), Admin Polres, Admin Polsek; daftar tugas tetap `canUpdateStatus = true`. (UJ-11.01)
2. **Given** Kejadian dengan laporan ganda, **When** dimulai dari laporan ganda, **Then** laporan utama dan ganda ikut Penanganan Berlangsung. (UJ-11.02)

### User Story 2 - Perubahan yang ditolak (Priority: P1) — 3a, 3b, 3c

**Acceptance Scenarios**:
1. **Given** state transition, **When** Berlangsung → Berlangsung atau → Ditugaskan atau status tak dikenal, **Then** 409 atau 422, status tetap. (UJ-11.03)
2. **Given** Petugas Polres lain, **When** mengubah status atau membuka detail, **Then** 403. (UJ-11.04)
3. **Given** Petugas Instansi, personel Polsek, Admin Polsek, Admin Polres, **When** mengubah status, **Then** 403. (UJ-11.05)
4. **Given** Laporan Diterima atau Diverifikasi, **When** Petugas Polres mengubah status, **Then** 403. (UJ-11.06)

## Requirements *(mandatory)*

### Functional Requirements
- **FR-001** (FR-21, BR-06): `POST /api/reports/:id/status` dengan `IN_PROGRESS` MUST hanya berhasil untuk Petugas Polres yang ditugaskan pada Kejadian berstatus Petugas Ditugaskan, dan mengubah seluruh Kejadian.
- **FR-002** (FR-17, BR-14): Notifikasi MUST dikirim ke Warga (nama petugas, tanpa posisi), Admin Polres, Admin Polsek wilayah.
- **FR-003** (BR-05): Lompatan atau mundur MUST 409; nilai tak dikenal 422.
- **FR-004** (FR-24, BR-18): Peran lain MUST 403; tidak ada endpoint konfirmasi instansi.

## Success Criteria *(mandatory)*
- **SC-001**: UJ-11.01–UJ-11.06 lulus.
- **SC-002**: Seluruh uji fitur lain tetap lulus (regresi).
