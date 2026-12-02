# Data Model: UC-05

Tidak ada tabel baru.

| Kelas | Operasi baru | Wujud |
|---|---|---|
| `ReportService` | `listMine(citizen, status?)`, `getDetail` versi Warga | `citizen-view.ts` |
| `Notification` | `markRead()` | `NotificationService.markRead` (kolom `is_read` sudah ada) |

Butir daftar: `id, reportNumber, reportedAt, receivedAt, district{name}, photoUrl, status, statusLabel, isDuplicate, primaryReportNumber`.

Detail Warga: `id, reportNumber, status, statusLabel, photoUrl, latitude, longitude, district{name}, policeSector{name}, reportedAt, receivedAt, description, isDuplicate, primaryReportNumber, duplicateNote, rejection{code,reason,note}, history[{status,statusLabel,actorName,note,createdAt}]`.


## Amandemen 2026-12-02

| Tabel | Kolom | Keterangan |
|---|---|---|
| `devices` (baru) | `id`, `token` (unik), `user_id`, `platform` (`android`), `created_at`, `updated_at` | Perangkat penerima push; satu token satu akun (yang terakhir mendaftar) |
| `notifications` | `pushed_at` (baru) | Waktu Notifikasi diambil untuk dikirim lewat FCM; baris lama diisi `created_at` |

Detail Warga bertambah `gpsAccuracy` (meter, boleh `null`).
