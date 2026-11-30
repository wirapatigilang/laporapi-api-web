# Feature Specification: UC-12 Menyelesaikan Pemadaman

**Feature Branch**: `011-uc12-resolve`

**Created**: 2026-11-25 · **Diubah**: 2026-11-30 (sebelumnya "Menyatakan Penanganan Selesai" oleh Admin Polres)

**Status**: Putaran ulang 2026-11-30 lolos Requirements Review, Preliminary Design Review, Critical Design Review, dan Black Box Testing

**Input**: Requirement aplikasi mobile v0.7 (BR-04, BR-06, BR-07, BR-16, BR-17, FR-17, FR-21, FR-22, P-15), BPMN to-be lane Petugas Polres ("Menyelesaikan pemadaman api [Resolved]", pesan permintaan konfirmasi ke Warga), teks UC-12 versi 5 sebagai dasar, domain model (Laporan, Kejadian, Riwayat Status, Notifikasi).

**Use case ICONIX**: UC-12 · **Aktor utama**: Petugas Polres · **Lapis**: API (tombol di aplikasi Android); web menampilkan status dan batas konfirmasi Warga.

## Teks use case (sumber, versi 2026-11-30)

**Prasyarat:** Kejadian berstatus Penanganan Berlangsung dan pengguna adalah Petugas Polres yang ditugaskan (UC-11). **Hasil akhir:** Status Kejadian menjadi Penanganan Selesai, waktu selesai tercatat sebagai dasar batas konfirmasi 3 hari, tiket Kejadian tetap terbuka, Warga diminta konfirmasi, dan pihak terkait menerima Notifikasi.

Basic course:
1. Petugas Polres membuka Kejadian di daftar tugas.
2. Petugas Polres menekan Selesaikan Pemadaman setelah api padam dan boleh menulis catatan; aplikasi menampilkan dialog konfirmasi.
3. Sistem memeriksa Petugas Polres yang ditugaskan dan status Penanganan Berlangsung.
4. Sistem mengubah status laporan utama dan laporan ganda menjadi Penanganan Selesai, mencatat Riwayat Status, dan menyimpan waktu selesai pada Kejadian. Tiket Kejadian belum ditutup (BR-07).
5. Sistem mengirim Notifikasi permintaan konfirmasi kepada setiap Warga pelapor (dengan keterangan penutupan otomatis 3 hari), dan Notifikasi "pemadaman selesai" kepada Admin Polres, Admin Polsek, Petugas Instansi penerima disposisi, dan personel Polsek yang dikerahkan.

Alternate course:
- **3a.** Status bukan Penanganan Berlangsung: "Status hanya boleh maju satu tahap"; status tetap.
- **3b.** Bukan Petugas Polres yang ditugaskan, atau peran lain: tidak diizinkan.
- **6a.** Laporan baru dalam 50 m dari Kejadian Penanganan Selesai: tidak digabung sebagai laporan ganda, membuat Kejadian baru (P-15, BR-17).

## Clarifications

### Session 2026-11-30 (penyelarasan mobile v0.7 dan BPMN)

- Q: Siapa yang menyatakan selesai? → A: Petugas Polres yang ditugaskan (BR-06, BPMN). Masukan dosen 25 Nov ("yang menyatakan Penanganan Selesai adalah Polres") dimaknai sebagai Petugas Polres, bukan Admin Polres. **Perlu dikonfirmasi ke dosen pembimbing.**
- Q: Endpoint? → A: `POST /api/reports/:id/resolve {note?}` atau `POST /api/reports/:id/status {nextStatus: "RESOLVED"}`; keduanya memakai aturan yang sama. Hanya `POLICE_OFFICER`.
- Q: Apakah tiket ditutup? → A: Tidak. `incidents.is_open` tetap `true`, `incidents.resolved_at` diisi. Tiket ditutup oleh UC-13 (Laporan Ditutup).
- Q: P-15 (laporan ganda pada Kejadian Resolved)? → A: Deteksi laporan ganda hanya memakai Kejadian terbuka yang statusnya bukan Penanganan Selesai; laporan baru membuat Kejadian baru. Keputusan kerja selaras BR-17.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Petugas Polres menyelesaikan pemadaman (Priority: P1)

**Acceptance Scenarios**:
1. **Given** Kejadian Penanganan Berlangsung dengan laporan ganda, **When** Petugas Polres yang ditugaskan menyelesaikan, **Then** 200, laporan utama dan ganda Penanganan Selesai, tiket tetap terbuka, `resolved_at` terisi, riwayat mencatat Petugas Polres, setiap Warga menerima permintaan konfirmasi (menyebut penutupan otomatis 3 hari), Admin Polres, Admin Polsek, dan Petugas Instansi menerima Notifikasi; detail Warga `canClose = true` dan `autoCloseAt = resolvedAt + 72 jam`; web Admin Polres menampilkan batas konfirmasi tanpa tombol selesai. (UJ-12.01)
2. **Given** Kejadian Penanganan Selesai, **When** laporan baru 30 m dikirim, **Then** Kejadian baru dibuat. (UJ-12.05)

### User Story 2 - Penyelesaian yang ditolak (Priority: P1) — 3a, 3b

**Acceptance Scenarios**:
1. **Given** masih Petugas Ditugaskan, **When** diselesaikan, **Then** 409, status tetap. (UJ-12.02)
2. **Given** Admin Polres, Admin Polsek, Petugas Instansi, **When** menyelesaikan lewat `/resolve` atau `/status`, **Then** 403. (UJ-12.03)
3. **Given** Petugas Polres lain, atau sudah selesai, **When** menyelesaikan, **Then** 403 atau 409. (UJ-12.04)

## Requirements *(mandatory)*

### Functional Requirements
- **FR-001** (FR-21, BR-06): Penanganan Berlangsung → Penanganan Selesai MUST hanya oleh Petugas Polres yang ditugaskan, untuk seluruh Kejadian.
- **FR-002** (BR-07, BR-16): Kejadian MUST tetap terbuka dan `resolved_at` MUST diisi sebagai dasar batas 72 jam.
- **FR-003** (FR-17): Warga MUST menerima permintaan konfirmasi; petugas terkait menerima Notifikasi.
- **FR-004** (P-15, BR-17): Deteksi laporan ganda MUST mengabaikan Kejadian Penanganan Selesai.
- **FR-005**: Web MUST menampilkan status dan batas konfirmasi tanpa tombol Nyatakan Selesai.

## Success Criteria *(mandatory)*
- **SC-001**: UJ-12.01–UJ-12.05 lulus.
- **SC-002**: Seluruh uji fitur lain tetap lulus (regresi).
