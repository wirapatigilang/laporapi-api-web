---
description: "Task list UC-10 Mendisposisikan Laporan dan Menugaskan Petugas Polres (putaran ulang 2026-11-30)"
---

# Tasks: UC-10 Mendisposisikan Laporan dan Menugaskan Petugas Polres

**Tests**: Wajib (constitution VI).

## Phase 1: Setup
- [x] T001 Peran `POLICE_OFFICER`, kegiatan `DISPOSITION_SENT`, tabel `assignments` (migrasi 012, 013); seed "Petugas Polres Sekadau"

## Phase 2: US1 Disposisi dan penugasan (P1) 🎯
- [x] T002 [US1] `DispositionService.dispose`, `PoliceOfficers.list`, penambah detail petugas dan Warga; route `POST /api/reports/:id/disposition`, `GET /api/police-officers`
- [x] T003 [US1] `NotificationService.dispositionRecipients`, `assignedOfficers`; `access.canView` untuk Petugas Polres dan personel Polsek
- [x] T004 [US1] `listAssignments` dan route `GET /api/assignments`
- [x] T005 [US1] Web: tombol Disposisi, `dispose-dialog`, kartu Penugasan dan Disposisi; hapus dialog Teruskan ke Instansi

## Phase 3: US2 Penolakan disposisi (P1)
- [x] T006 [US2] Validasi 422/409/403 dan pesan di dialog

## Phase 4: Uji
- [x] T007 `tests/blackbox/web/uc10-disposition.test.ts` UJ-10.01–10.07; hapus `uc10-dispatch.test.ts`
- [x] T008 Regresi seluruh rangkaian


## Amandemen 2026-12-02 (permintaan tim mobile)
- [x] TB01 `assignedAt = LEAST(assigned_at, dispatched_at)` di `assignment-view.ts`
- [x] TB02 Uji UJ-10.08; regresi seluruh rangkaian
