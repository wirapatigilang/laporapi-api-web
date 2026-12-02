---
description: "Task list UC-09 Menetapkan Prioritas dan Mengerahkan Personel Polsek (putaran ulang 2026-11-30)"
---

# Tasks: UC-09 Menetapkan Prioritas dan Mengerahkan Personel Polsek

**Tests**: Wajib (constitution VI).

## Phase 1: Setup
- [x] T001 Migrasi `012_mobile_v07_enums.sql` dan `013_priority_assignments_closure.sql`; label `PRIORITY_LABELS` dan kegiatan baru di `lib/activity.ts`
- [x] T002 Seed: "Admin Polsek Sekadau Hilir" (`SECTOR_ADMIN`) dan "Personel Polsek Sekadau Hilir" (`AGENCY_OFFICER` bersatuan Polsek)

## Phase 2: US1 Prioritas (P1) 🎯
- [x] T003 [US1] `SectorPriorityService.setPriority` + penambah daftar/detail; route `POST /api/reports/:id/priority`
- [x] T004 [US1] Web: grup Kondisi darurat, dialog konfirmasi prioritas, tanda Darurat di detail dan Dasbor, catatan prioritas di dialog verifikasi

## Phase 3: US2 Personel Polsek (P1)
- [x] T005 [US2] `assignPersonnel`, `withdrawPersonnel`, `listPersonnel`; route `sector-personnel`, `sector-personnel/withdraw`
- [x] T006 [US2] Web: dialog Tugaskan Personel (Pilih Semua, penghitung), dialog Tarik Personel
- [x] T007 [US2] UC-08: Notifikasi penolakan ke Admin Polsek menyebut personel yang masih dikerahkan

## Phase 4: Uji
- [x] T008 [US1–US3] `tests/blackbox/web/uc09-priority.test.ts` UJ-09.01–09.06; hapus `uc09-standby.test.ts`
- [x] T009 Regresi seluruh rangkaian


## Amandemen 2026-12-02 (permintaan tim mobile)
- [x] TB01 Uji UJ-09.07 (penerima notifikasi penugasan dan penarikan); tanpa perubahan kode

## Amandemen 2026-12-02 (b): siaga darurat
- [x] TC01 Spec: penerima, isi, dan akses detail Notifikasi siaga darurat
- [x] TC02 `NotificationService.sectorPersonnel`; Notifikasi siaga di `SectorPriorityService.setPriority` (hanya saat berubah menjadi Darurat)
- [x] TC03 `canOfficerSee`: personel Polsek wilayah melihat detail Kejadian Darurat
- [x] TC04 Uji UJ-09.08–09.10; UJ-09.07 disesuaikan (personel lain menerima Notifikasi siaga); regresi seluruh rangkaian
