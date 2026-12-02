---
description: "Task list UC-05 Memantau Status Laporan"
---

# Tasks: UC-05 Memantau Status Laporan

**Tests**: Wajib (constitution VI).

## Phase 1: US1 Daftar (P1) 🎯
- [x] T001 [US1] `listMine` di `apps/api/src/services/citizen-view.ts`; route `GET /api/reports/mine`
- [x] T002 [US1] Uji UJ-05.01–05.03

## Phase 2: US2 Detail (P1)
- [x] T003 [US2] `citizenDetail`, pengalihan Warga di `getDetail`
- [x] T004 [US2] Uji UJ-05.04–05.07

## Phase 3: US3 Notifikasi (P2)
- [x] T005 [US3] `NotificationService.markRead`, route `POST /api/notifications/:id/read`; Notifikasi verifikasi menyebut nama Admin
- [x] T006 [US3] Uji UJ-05.08


## Amandemen 2026-11-30
- [x] TA01 Sesuaikan kode (`citizen-view`, penambah detail `DispositionService` dan `ClosureService`) dengan spec amandemen
- [x] TA02 Perbarui kasus uji: UJ-05.04 (nama Petugas Polres, `canClose: false`)
- [x] TA03 Regresi seluruh rangkaian (135/135 lulus)


## Amandemen 2026-12-02 (permintaan tim mobile)
- [x] TB01 Spec, plan, data model, kontrak (`POST /api/devices`, isi push, `gpsAccuracy`, satu Notifikasi per Warga)
- [x] TB02 Migrasi `014_devices_push.sql`; `DeviceService`, route `POST /api/devices`
- [x] TB03 `PushService` (FCM HTTP v1, dikonfigurasi lewat variabel lingkungan, dilewati bila tidak ada)
- [x] TB04 `gpsAccuracy` di `citizenDetail`; `NotificationService.latestPerCitizen` di enam layanan perubahan status
- [x] TB05 FCM tiruan dan service account uji (`tests/blackbox/fcm-mock.ts`, `fcm-test-account.ts`); uji UJ-05.09–05.14
- [x] TB06 Regresi seluruh rangkaian
- [ ] TB07 (penulis) Lengkapi robustness dan sequence UC-05 dengan Perangkat dan pengiriman push
