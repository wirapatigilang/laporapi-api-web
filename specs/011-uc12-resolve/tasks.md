---
description: "Task list UC-12 Menyelesaikan Pemadaman (putaran ulang 2026-11-30)"
---

# Tasks: UC-12 Menyelesaikan Pemadaman

**Tests**: Wajib (constitution VI).

## Phase 1: Setup
- [x] T001 Kolom `incidents.resolved_at` (migrasi 013)

## Phase 2: US1 Petugas Polres menyelesaikan (P1) 🎯
- [x] T002 [US1] `ResolutionService.markResolved`, `IncidentCommands.markResolved`; route `/resolve` untuk `POLICE_OFFICER`
- [x] T003 [US1] Notifikasi permintaan konfirmasi Warga dan Notifikasi petugas terkait
- [x] T004 [US1] `listOpen` mengecualikan Kejadian `RESOLVED` (P-15)
- [x] T005 [US1] Web: hapus tombol Nyatakan Selesai; tampilkan batas konfirmasi

## Phase 3: US2 Penolakan (P1)
- [x] T006 [US2] 403/409 lewat `ensureAssignedPoliceOfficer` dan `transitionError`

## Phase 4: Uji
- [x] T007 `tests/blackbox/uc12-resolve.test.ts` UJ-12.01–12.05; hapus `web/uc12-resolve.test.ts`
- [x] T008 Regresi seluruh rangkaian
