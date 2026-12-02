# Glosarium Lapor Api

Padanan istilah domain (skripsi, teks use case, antarmuka) dengan nama dalam kode. Sumber: `use-case-sementara.md` versi 4, artefak ICONIX ("Konvensi bahasa"), dan sejak 30 November 2026 requirement aplikasi mobile v0.7 serta BPMN to-be. Nama tampilan di layar tetap bahasa Indonesia.

## Objek domain

| Istilah domain | Identifier kode | Tabel basis data | Catatan |
|---|---|---|---|
| Pengguna | `User` | `users` | |
| Peran | `Role` | kolom `users.role` | `CITIZEN` (Warga), `ADMIN` (Admin Polres), `SECTOR_ADMIN` (Admin Polsek; sebelum 30 Nov 2026 `SECTOR_OPERATOR`/Operator Polsek), `POLICE_OFFICER` (Petugas Polres), `AGENCY_OFFICER` (Petugas Instansi, termasuk personel Polsek) |
| Petugas Polres | peran `POLICE_OFFICER` | `users.role = 'POLICE_OFFICER'` | satu per Kejadian (P-09), memakai aplikasi Android |
| Personel Polsek | peran `AGENCY_OFFICER` dengan `police_sector_id` | `users.police_sector_id` (tanpa `agency_id`) | dikerahkan Admin Polsek pada kejadian Darurat |
| Warga (masyarakat, sebelum 25 November 2026 bernama Pelapor) | peran `CITIZEN` | `users.role = 'CITIZEN'` | Pada Laporan, Warga pengirimnya tetap disebut `reporterId` (kolom `reports.reporter_id`) karena menyatakan hubungan "yang melaporkan" |
| Polsek | `PoliceSector` | `police_sectors` | |
| Kecamatan | `District` | `districts` | batas wilayah GeoJSON (`boundary`) |
| Instansi | `Agency` | `agencies` | |
| Disposisi (sebelumnya Penerusan) | `Dispatch` | `dispatches` | dikirim ke seluruh Instansi sekaligus (BPMN: broadcast) |
| Penugasan | `Assignment` | `assignments` | `kind`: `POLICE_OFFICER` (Petugas Polres oleh Admin Polres) / `SECTOR_PERSONNEL` (personel Polsek oleh Admin Polsek); penarikan = `withdrawn_at` |
| Prioritas | `IncidentPriority` | `incidents.priority` | `EMERGENCY` (Darurat) / `NON_EMERGENCY` (Tidak Darurat), ditetapkan Admin Polsek saat Laporan Diterima |
| Batas konfirmasi Warga | `autoCloseAt` | (dihitung dari `incidents.resolved_at` + 72 jam) | |
| Laporan | `Report` | `reports` | |
| Laporan ganda | duplicate report | `reports.incident_id` ≠ laporan utama | |
| Kejadian | `Incident` | `incidents` | tiket terbuka = `is_open = true` |
| Laporan utama | primary report | `incidents.primary_report_id` | |
| Riwayat Status | `StatusHistory` | `status_histories` | `type`: `STATUS` / `ACTIVITY` (kegiatan); jenis kegiatan di kolom `activity` |
| Notifikasi | `Notification` | `notifications` | |
| Perangkat (HP penerima notifikasi push) | `Device` | `devices` | token FCM, amandemen 2026-12-02 |
| Alasan Penolakan | `RejectionReason` | `rejection_reasons` | kode `CONTROLLED_BURNING`, `LOCATION_MISMATCH`, `UNCLEAR_PHOTO`, `PRANK`, `OTHER` (wajib catatan) |
| Tanda "personel Polsek dikerahkan" | `sectorPersonnelDeployed` | (dihitung dari `assignments`) | |
| Kata sandi awal | `initialPassword` | (tidak disimpan) | ditampilkan sekali saat akun petugas dibuat |
| Titik Panas | `Hotspot` | (tidak disimpan) | data NASA FIRMS |
| Nomor laporan | `reportNumber` | `reports.report_number` | format `[SEPAKATI]`, lihat Clarifications UC-04 |
| Nomor unik perangkat | `clientId` | `reports.client_id` | kirim ulang draf tanpa duplikat |
| Sumber lokasi | `locationSource` | `reports.location_source` | `DEVICE` (GPS perangkat) / `PHOTO` (EXIF) |
| Tanda selisih lokasi | `hasLocationMismatch`, `locationMismatchMeters` | | selisih EXIF vs GPS > 50 m |
| Penanda kanal | `channel` | | `web` / `android` saat masuk |

## Status laporan (`ReportStatus`)

| Kode | Nama tampilan | Diubah oleh |
|---|---|---|
| `RECEIVED` | Laporan Diterima | Sistem |
| `VERIFIED` | Laporan Diverifikasi | Admin Polres |
| `REJECTED` | Laporan Ditolak | Admin Polres (hanya dari Laporan Diterima, BPMN to-be) |
| `ASSIGNED` | Petugas Ditugaskan | Admin Polres saat menugaskan Petugas Polres |
| `IN_PROGRESS` | Penanganan Berlangsung | Petugas Polres yang ditugaskan |
| `RESOLVED` | Penanganan Selesai | Petugas Polres yang ditugaskan |
| `CLOSED` | Laporan Ditutup | Warga pelapor, atau Sistem 72 jam setelah Penanganan Selesai |

Status akhir: `REJECTED` dan `CLOSED`. Laporan tidak dibuka ulang; jalur "Api Belum Padam" (26 November 2026) tidak dipakai lagi sejak 30 November 2026.

Status Petugas Menuju Lokasi (`EN_ROUTE`) tidak dipakai (keputusan 24 November 2026); keberangkatan tim dicatat sebagai `ACTIVITY`.

## Kegiatan Riwayat Status (`ActivityKind`)

| Kode | Nama tampilan | Dicatat oleh |
|---|---|---|
| `FIELD_CHECK_REQUESTED` | Permintaan cek lapangan | Admin Polres (UC-07 1a) |
| `PRIORITY_SET` | Prioritas ditetapkan | Admin Polsek (UC-09) |
| `SECTOR_PERSONNEL_ASSIGNED` | Personel Polsek ditugaskan | Admin Polsek (UC-09, hanya Darurat) |
| `SECTOR_PERSONNEL_WITHDRAWN` | Personel Polsek ditarik | Admin Polsek (UC-09, setelah Laporan Ditolak) |
| `DISPOSITION_SENT` | Disposisi dikirim ke seluruh instansi | Admin Polres (UC-10) |

Kode lama `SECTOR_STANDBY`, `AGENCY_ADDED`, `DISPATCH_CONFIRMED`, `TEAM_DEPARTED`, `SECTOR_PERSONNEL_DEPARTED` tetap ada di enum basis data agar riwayat lama terbaca, tetapi tidak dicatat lagi.

## Halaman dan layar (boundary)

| Nama di use case | Identifier |
|---|---|
| Halaman Masuk | `LoginPage` (`/login`) |
| Dasbor Laporan | `DashboardPage` (`/dashboard`) |
| Halaman Detail Laporan | `ReportDetailPage` (`/reports/[id]`) |
| Dialog Tolak Laporan | `RejectReportDialog` |
| Dialog Disposisi dan Penugasan Petugas Polres | dialog `dispose-dialog` |
| Dialog Prioritas / Tugaskan Personel / Tarik Personel (Admin Polsek) | dialog `priority-dialog` / `personnel-dialog` / `withdraw-dialog` |
| Halaman Kelola Akun | `OfficerManagementPage` (`/officers`) |
| Daftar Notifikasi (web) | `NotificationsPage` (`/notifications`) |
| Dialog Konfirmasi (verifikasi, selesai, nonaktif) | dialog di `/reports/[id]` dan `/officers` |
| Layar Daftar / Masuk / Isi Laporan (Android) | `RegisterScreen` / `LoginScreen` / `ReportFormScreen` |
| Layar Daftar Tugas / Ubah Status / Nyatakan Selesai (Android) | dilayani `GET /api/assignments`, `POST /api/reports/:id/status`, `POST /api/reports/:id/close` |

## Layanan API (control)

`AuthService`, `ReportService`, `ExifService`, `GeoService`, `DuplicateDetectionService`, `NotificationService`, `DeviceService`, `PushService`, `ReportNumberService`, `FirmsClient`, `DashboardStream`, `VerificationService`, `RejectionService`, `SectorPriorityService`, `DispositionService`, `HandlingService`, `ResolutionService`, `ClosureService` (beserta `AutoCloseJob`), `OfficerAccountService`.
