---
description: "Task list UC-11 Memulai Penanganan (putaran ulang 2026-11-30)"
---

# Tasks: UC-11 Memulai Penanganan

**Tests**: Wajib (constitution VI).

## Phase 1: US1 Petugas Polres memulai penanganan (P1) 🎯
- [x] T001 [US1] `HandlingService.update/start`, `ensureAssignedPoliceOfficer`; route `/status` untuk `POLICE_OFFICER`
- [x] T002 [US1] Notifikasi Warga, Admin Polres, Admin Polsek
- [x] T003 Hapus endpoint dan tombol konfirmasi/berangkat instansi serta keberangkatan Polsek

## Phase 2: US2 Penolakan (P1)
- [x] T004 [US2] 403 `NOT_ASSIGNED`, 409 `INVALID_TRANSITION`, 422 `nextStatus`

## Phase 3: Uji
- [x] T005 `tests/blackbox/uc11-handling.test.ts` UJ-11.01–11.06 (lapis API); hapus `web/uc11-handling.test.ts`
- [x] T006 Regresi seluruh rangkaian
