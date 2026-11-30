# Feature Specification: UC-13 Menyatakan Pemadaman Selesai (Menutup Laporan)

**Feature Branch**: `013-uc13-close-report`

**Created**: 2026-11-26 · **Diubah**: 2026-11-30

**Status**: Lolos Requirements Review, Preliminary Design Review, Critical Design Review, dan Black Box Testing (2026-11-30)

**Input**: Requirement aplikasi mobile v0.7 (BR-05, BR-07, BR-09, BR-16, BR-17, FR-17, FR-23, P-14, P-15), BPMN to-be (gerbang berbasis peristiwa setelah [Resolved]: "Konfirmasi warga diterima" → [Closed], "3 hari tanpa konfirmasi" → [Closed] otomatis; anotasi "Closed dan Rejected adalah status akhir"), keputusan Gilang 26 November 2026 (status ketujuh Laporan Ditutup), domain model (Laporan, Kejadian, Riwayat Status, Notifikasi).

**Use case ICONIX**: UC-13 · **Aktor utama**: Warga (pelapor mana pun dalam Kejadian) · **Aktor pendukung**: Waktu (penutupan otomatis) · **Lapis**: API (tombol di aplikasi Android); web menampilkan status dan riwayat.

## Teks use case (sumber, versi 2026-11-30)

**Prasyarat:** Kejadian berstatus Penanganan Selesai (UC-12); Warga pelapor sudah masuk. **Hasil akhir:** Status Kejadian menjadi Laporan Ditutup, tiket Kejadian ditutup, Riwayat Status tercatat, dan pihak terkait menerima Notifikasi.

Basic course:
1. Warga membuka Notifikasi "pemadaman selesai, mohon konfirmasi" atau memilih Laporan di Layar Riwayat. Sistem mengembalikan Detail Laporan berstatus Penanganan Selesai beserta batas waktu konfirmasi (3 hari sejak Penanganan Selesai).
2. Warga menekan Nyatakan Selesai; aplikasi menampilkan dialog konfirmasi.
3. Sistem memeriksa Laporan dapat dilihat Warga (miliknya, termasuk laporan ganda) dan status Kejadian Penanganan Selesai.
4. Sistem mengubah status laporan utama dan semua laporan ganda menjadi Laporan Ditutup, menutup tiket Kejadian, dan mencatat Riwayat Status dengan Warga sebagai pengubah.
5. Sistem mengirim Notifikasi kepada pelapor lain dalam Kejadian, Admin Polres, Admin Polsek wilayah, dan Petugas Polres yang ditugaskan.

Alternate course:
- **2a.** Tidak ada konfirmasi dalam 3 × 24 jam sejak Penanganan Selesai: Sistem menutup otomatis; pengubah kosong (ditampilkan "Sistem"), catatan "Ditutup otomatis setelah 3 hari tanpa konfirmasi Warga"; Notifikasi ke semua Warga pelapor dan petugas terkait.
- **3a.** Status belum Penanganan Selesai: "Pemadaman belum dinyatakan selesai oleh Petugas Polres".
- **3b.** Laporan sudah ditutup (oleh pelapor lain atau otomatis): "Laporan sudah ditutup".
- **3c.** Laporan ditolak: "Laporan sudah ditolak".
- **3d.** Laporan milik Warga lain, atau pengguna bukan Warga: tidak diizinkan.
- **6a.** Api menyala lagi setelah Laporan Ditutup: Warga membuat laporan baru; Kejadian lama tidak dibuka ulang (BR-17).

## Clarifications

### Session 2026-11-30 (penyelarasan mobile v0.7 dan BPMN)

- Q: Jalur "Api Belum Padam" (`reject-closure`, keputusan 26 Nov)? → A: **Dihapus.** BR-17 mobile dan BPMN tidak memuatnya; Kejadian tidak dibuka ulang. Endpoint `POST /api/reports/:id/reject-closure` tidak dibuat.
- Q: Siapa yang boleh menutup (P-14)? → A: Pelapor mana pun dalam Kejadian (laporan utama atau laporan ganda); konfirmasi pertama menutup. Asumsi sementara dokumen mobile.
- Q: Endpoint? → A: `POST /api/reports/:id/close` tanpa isi, hanya `CITIZEN`. Contoh mobile `POST /incidents/{id}/close` tidak dipakai karena Warga hanya mengenal id Laporan. **[SEPAKATI dengan Android]**
- Q: Urutan pemeriksaan? → A: Token (401) → peran `CITIZEN` (403) → penutupan otomatis yang jatuh tempo dijalankan → Laporan ada (404) → dapat dilihat Warga (403) → status Kejadian (409 `NOT_RESOLVED` / `ALREADY_CLOSED` / `ALREADY_PROCESSED`).
- Q: Dasar batas 3 hari? → A: `incidents.resolved_at` (UC-12). `autoCloseAt = resolvedAt + 72 jam`; tepat 72 jam sudah ditutup. Konstanta `AUTO_CLOSE_HOURS = 72`.
- Q: Bagaimana penutupan otomatis berjalan? → A: `AutoCloseJob` di proses API tiap 1 menit, dan `ClosureService.autoCloseExpired()` juga dipanggil sebelum Laporan dibaca (`GET /api/reports/:id`, `GET /api/reports/mine`, `GET /api/incidents`) dan sebelum `close`. Batas dapat diuji Black Box dengan menyiapkan `resolved_at` di basis data uji.
- Q: Isi detail Warga? → A: `resolvedAt`, `autoCloseAt` (hanya selama `RESOLVED`), `canClose` (status `RESOLVED`). Detail petugas: `resolvedAt`, `autoCloseAt`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Warga menyatakan pemadaman selesai (Priority: P1)

**Acceptance Scenarios**:
1. **Given** Kejadian Penanganan Selesai dengan satu laporan ganda, **When** Warga pembuat laporan utama memanggil `close`, **Then** 200; utama dan ganda Laporan Ditutup; tiket ditutup; riwayat mencatat Warga; pelapor laporan ganda, Admin Polres, Admin Polsek, dan Petugas Polres menerima Notifikasi; detail `canClose = false`, `autoCloseAt = null`. (UJ-13.01)
2. **Given** Kejadian Penanganan Selesai, **When** pembuat laporan ganda memanggil `close`, **Then** 200; penutupan kedua oleh pelapor lain 409 "Laporan sudah ditutup". (UJ-13.02)
3. **Given** Penanganan Selesai, **When** Warga membuka detail, **Then** `canClose = true` dan `autoCloseAt − resolvedAt = 72 jam`. (UJ-13.05)

### User Story 2 - Penutupan otomatis (Priority: P1) — 2a

**Acceptance Scenarios**:
1. **Given** `resolved_at` = sekarang − 71 jam 59 menit, **When** detail dibaca, **Then** tetap Penanganan Selesai; **Given** `resolved_at` = sekarang − 72 jam, **Then** Laporan Ditutup, riwayat tanpa pengubah dengan catatan penutupan otomatis, Notifikasi ke Admin Polres, dan `close` setelahnya 409. (UJ-13.06)

### User Story 3 - Penutupan yang ditolak dan dampak (Priority: P1) — 3a–3d, 6a

**Acceptance Scenarios**:
1. **Given** Penanganan Berlangsung, **When** `close`, **Then** 409 "Pemadaman belum dinyatakan selesai oleh Petugas Polres"; `canClose = false`. (UJ-13.03)
2. **Given** Warga lain, Admin Polres, Petugas Polres, **When** `close`, **Then** 403/404; status tetap. (UJ-13.04)
3. **Given** Kejadian Laporan Ditutup, **When** laporan baru 30 m dikirim, **Then** Kejadian baru. (UJ-13.07)

### User Story 4 - Tampilan web (Priority: P2)

**Acceptance Scenarios**:
1. **Given** Laporan Ditutup, **When** Admin Polres membuka Halaman Detail Laporan, **Then** status Laporan Ditutup tampil dan tombol Verifikasi serta Tolak nonaktif. (UJ-13.08)

### Edge Cases

- Warga menutup tepat saat penjadwal menutup otomatis: status diperiksa ulang di dalam transaksi berkunci; hanya satu berhasil, yang lain 409 "Laporan sudah ditutup".

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** (FR-23, BR-16): `POST /api/reports/:id/close` MUST mengubah seluruh Kejadian dari Penanganan Selesai menjadi Laporan Ditutup, menutup tiket, mencatat Warga sebagai pengubah, dan mengirim Notifikasi.
- **FR-002** (BR-16): Sistem MUST menutup otomatis Kejadian dengan `now ≥ resolvedAt + 72 jam`, pengubah kosong, catatan tetap, Notifikasi ke Warga dan petugas.
- **FR-003** (P-14): Pelapor mana pun dalam Kejadian MAY menutup; Warga lain dan peran lain MUST mendapat 403/404.
- **FR-004** (BR-05, BR-07): `ReportStatus` MUST memuat `CLOSED`; transisi sah `RESOLVED → CLOSED`; status akhir `REJECTED` dan `CLOSED`.
- **FR-005** (BR-17): Kejadian Laporan Ditutup MUST tidak dibuka ulang; laporan baru membuat Kejadian baru.
- **FR-006** (FR-23): Detail Warga MUST memuat `resolvedAt`, `autoCloseAt`, `canClose`.
- **FR-007**: Web MUST menampilkan label dan warna Laporan Ditutup, tanpa tombol perubahan status.

## Success Criteria *(mandatory)*

- **SC-001**: UJ-13.01–UJ-13.08 lulus.
- **SC-002**: Seluruh uji fitur lain tetap lulus (regresi).

## Dampak ke fitur terdahulu (kontrak API bersama)

| Fitur | Perubahan | Uji ulang |
|---|---|---|
| 003-uc04 | Enum status bertambah `CLOSED`; Kejadian `RESOLVED`/`CLOSED` bukan kandidat laporan ganda | UJ-04 deteksi ganda |
| 004-uc06 | Saringan dan warna peta `CLOSED`; statistik "Selesai dan ditutup" | UJ-06 |
| 006-uc08 | Penolakan hanya dari Laporan Diterima | UJ-08.08 |
| 007-uc05 | Filter `status=CLOSED`; detail menambah `resolvedAt`, `autoCloseAt`, `canClose` | UJ-05 |
| 011-uc12 | `RESOLVED` bukan lagi status akhir; tiket tidak ditutup; `resolved_at` diisi | UJ-12 |
