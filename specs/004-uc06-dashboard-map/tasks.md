---
description: "Task list UC-06 Melihat Daftar dan Peta Laporan"
---

# Tasks: UC-06 Melihat Daftar dan Peta Laporan

**Tests**: Wajib (constitution VI).

## Phase 1: Setup
- [x] T001 Pasang `leaflet@1.9.4` di `apps/web`
- [x] T002 [P] Layanan FIRMS tiruan `tests/blackbox/firms-mock.ts` dan penyiap skenario `tests/blackbox/scenario.ts`

## Phase 2: Foundational
- [x] T003 Cakupan per peran `apps/api/src/services/access.ts`
- [x] T004 [P] `IncidentQueries.list` `apps/api/src/repositories/incident-repository.ts`
- [x] T005 [P] `FirmsClient` `apps/api/src/services/firms-client.ts`
- [x] T006 [P] `DashboardStream` `apps/api/src/services/dashboard-stream.ts`

## Phase 3: US1 + US2 Daftar, peta, cakupan (P1) 🎯
- [x] T007 [US1] `listIncidents`, `parseIncidentFilter` `apps/api/src/services/report-view.ts`; route `GET /api/incidents`, `/api/districts`, `/api/police-sectors`
- [x] T008 [US1] Komponen `LeafletMap`, `StatusBadge`, `AppHeader`; halaman `routes/dashboard`
- [x] T009 [US1/US2] Uji UJ-06.01–UJ-06.04, UJ-06.11, UJ-06.12

## Phase 4: US4 Detail dan titik panas (P1)
- [x] T010 [US4] `getDetail`, `getPhoto`; route `GET /api/reports/:id`, `/photo`
- [x] T011 [US4] Halaman `routes/reports/[id]` dan penerus foto
- [x] T012 [US4] Uji UJ-06.06–UJ-06.10

## Phase 5: US3 Siaran Laporan baru (P2)
- [x] T013 [US3] `GET /api/stream`, siaran dari `ReportService.submit`, penerus `routes/dashboard/stream`, `EventSource` di dasbor
- [x] T014 [US3] Uji UJ-06.05


## Amandemen 2026-11-30
- [x] TA01 Sesuaikan kode (`report-view.scopeFor`, `DashboardStream`, Dasbor web) dengan spec amandemen
- [x] TA02 Perbarui kasus uji: UJ-06.04 dan UJ-06.07 (Admin Polsek), UJ-06.10 (Admin Polsek di luar wilayah)
- [x] TA03 Regresi seluruh rangkaian (135/135 lulus)


## Amandemen 2026-12-01 (batas Kecamatan di peta)
- [x] TB01 `GeoService.districtBoundaries` dan `simplifyGeometry` (Douglas–Peucker); route `GET /api/districts/boundaries`
- [x] TB02 `LeafletMap`: lapisan batas (pane sendiri), label nama, popup Polsek, kontrol lapisan, sorotan wilayah Polsek; dipakai di Dasbor dan Detail Laporan
- [x] TB03 Uji UJ-06.13 dan UJ-06.14
- [x] TB04 Regresi seluruh rangkaian (137/137 lulus)



## Amandemen 2026-12-02 (pembaruan langsung lewat SSE)
- [x] TC01 Spec, plan, kontrak `GET /api/stream` (peristiwa `notification`, denyut, tajuk)
- [x] TC02 `DashboardStream.notifyUnread`, `notifyAfterCommit`, tajuk anti-penyanggaan; `NotificationService` memanggilnya; siaran `requestFieldCheck`
- [x] TC03 Web: `lib/live.svelte.ts`, penerus `/stream`, jumlah belum dibaca langsung di `AppHeader`, pembaruan Dasbor, Detail Laporan, Notifikasi
- [x] TC04 Uji UJ-06.15–UJ-06.18
- [x] TC05 Regresi seluruh rangkaian


## Amandemen 2026-12-02 b (cadangan tarik berkala)
- [x] TD01 Spec, plan, kontrak `GET /api/stream/poll`, peristiwa `ping`
- [x] TD02 `DashboardStream.poll` dan penyangga peristiwa; route API dan penerus web
- [x] TD03 Klien: pengawas dan mode tarik berkala
- [x] TD04 Uji UJ-06.19–06.20 dan regresi (160/160)
