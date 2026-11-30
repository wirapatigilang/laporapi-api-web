---
description: "Task list UC-13 Menyatakan Pemadaman Selesai"
---

# Tasks: UC-13 Menyatakan Pemadaman Selesai

**Tests**: Wajib (constitution VI).

## Phase 1: Setup
- [x] T001 Enum `CLOSED` (migrasi 012), `incidents.resolved_at` (migrasi 013); `lib/status.ts` dan label web

## Phase 2: US1 Warga menutup (P1) 🎯
- [x] T002 [US1] `ClosureService.close`; route `POST /api/reports/:id/close`
- [x] T003 [US1] Penambah detail Warga (`resolvedAt`, `autoCloseAt`, `canClose`) dan petugas

## Phase 3: US2 Penutupan otomatis (P1)
- [x] T004 [US2] `autoCloseExpired`, `startAutoCloseJob`, kait `registerBeforeRead`

## Phase 4: US3–US4 Penolakan dan tampilan web
- [x] T005 [US3] 409/403 sesuai urutan pemeriksaan
- [x] T006 [US4] Web: label, warna, `close-deadline`

## Phase 5: Uji
- [x] T007 `tests/blackbox/uc13-close.test.ts` UJ-13.01–13.08
- [x] T008 Regresi seluruh rangkaian
