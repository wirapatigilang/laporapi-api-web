# Implementation Plan: UC-05 Memantau Status Laporan

**Branch**: `007-uc05-track-status` · **Date**: 2026-11-25 · **Spec**: [spec.md](spec.md)

## Summary

API untuk aplikasi Android: daftar Laporan milik Warga, Detail Laporan versi Warga, dan penandaan Notifikasi dibaca. Tidak ada perubahan skema dan tidak ada halaman web (Warga memakai Android).

## Technical Context

TypeScript, Bun 1.4.4, ElysiaJS 1.4, PostgreSQL 16 (tanpa migrasi) · Uji: `bun test` lewat HTTP.

## Constitution Check

| Prinsip | Status |
|---|---|
| I. Satu UC = satu fitur | Ya |
| III. Konvensi bahasa | `listMine`, `citizenDetail`, `markRead`; pesan Indonesia |
| V. Kontrak API bersama | Endpoint baru; bentuk detail Warga didokumentasikan untuk Android |
| VI. Black Box sebagai bukti | UJ-05.01–UJ-05.08 |
| VII. Keamanan data | Detail Warga tanpa data pelapor lain (NFR-03) |

## Design

- `services/citizen-view.ts`: `listMine(citizen, query)`, `citizenDetail(report)`, titik perluasan `registerCitizenDetailExtender` (Instansi yang menangani, UC-10).
- `services/report-view.ts`: `getDetail` mengalihkan Warga ke `citizenDetail`.
- `routes/reports.ts`: `GET /api/reports/mine`. `routes/notifications.ts`: `POST /api/notifications/:id/read`.
- Notifikasi verifikasi menyebut nama Admin (FR-16).


## Amandemen 2026-11-30

Constitution Check ulang terhadap v2.0.0: lolos. Bagian kode yang berubah: `citizen-view`, penambah detail `DispositionService` dan `ClosureService`. Kontrak di `contracts/openapi.yaml` diperbarui bila menyangkut fitur ini.


## Amandemen 2026-12-02 (permintaan tim mobile)

Constitution Check: I (tetap UC-05, Notifikasi milik UC-05 langkah 4), II (spec diubah lebih dulu), III (`DeviceService`, `PushService`, tabel `devices`; pesan Indonesia), IV (tanpa pustaka baru: FCM HTTP v1 lewat `fetch`, tanda tangan JWT RS256 lewat Web Crypto bawaan Bun), V (endpoint baru dan field baru bersifat tambahan, kontrak lama tidak berubah), VI (UJ-05.09–05.14), VII (kredensial FCM hanya dari variabel lingkungan): **lolos**.

Rancangan:
- Migrasi `014_devices_push.sql`: tabel `devices (token UNIQUE, user_id, platform)`, kolom `notifications.pushed_at`.
- `routes/devices.ts` + `services/device-service.ts`: `POST /api/devices` (`INSERT … ON CONFLICT (token) DO UPDATE SET user_id`).
- `services/push-service.ts`: `NotificationService.send` dan `notifyNewReport` memanggil `PushService.schedule()`; `flush()` mengambil Notifikasi `pushed_at IS NULL` (umur ≤ 15 menit) dengan `FOR UPDATE SKIP LOCKED`, menandainya, lalu mengirim ke perangkat penerima. Karena dibaca dari basis data, Notifikasi dari transaksi yang dibatalkan tidak pernah dikirim. Pemeriksaan berkala tiap `FCM_POLL_INTERVAL_MS` (bawaan 5 detik) sebagai cadangan. Jawaban FCM 404/`UNREGISTERED` menghapus perangkat.
- `NotificationService.latestPerCitizen(members)`: dipakai di layanan verifikasi, penolakan, disposisi, penanganan, penyelesaian, dan penutupan.
- `citizen-view.citizenDetail`: tambah `gpsAccuracy`.
- Variabel lingkungan: `FCM_SERVICE_ACCOUNT_FILE` atau `FCM_SERVICE_ACCOUNT_JSON`; untuk uji `FCM_API_BASE_URL` (FCM tiruan `tests/blackbox/fcm-mock.ts`).
- Artefak ICONIX UC-05 (robustness, sequence) perlu dilengkapi penulis: entitas Perangkat dan kontrol pengiriman push.
