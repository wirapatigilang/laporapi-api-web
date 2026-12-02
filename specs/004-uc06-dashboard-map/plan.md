# Implementation Plan: UC-06 Melihat Daftar dan Peta Laporan

**Branch**: `004-uc06-dashboard-map` · **Date**: 2026-11-25 · **Spec**: [spec.md](spec.md)

## Summary

API menambah daftar Kejadian bersaringan dan bercakupan peran, detail Laporan beserta foto, siaran SSE untuk Laporan baru, dan petunjuk titik panas NASA FIRMS. Web menambah Dasbor Laporan (tabel + peta Leaflet/OSM) dan Halaman Detail Laporan.

## Technical Context

**Language/Version**: TypeScript, Bun 1.4.4 · **Primary Dependencies**: ElysiaJS 1.4, SvelteKit 3.4 + Svelte 5, Leaflet 1.9.4 · **Storage**: PostgreSQL 16 (tanpa perubahan skema) · **Testing**: `bun test` (API) dan Playwright 1.63 (web), layanan FIRMS tiruan di port 3199 · **Constraints**: token tetap di cookie `httpOnly`; Haversine di API

## Constitution Check

| Prinsip | Status |
|---|---|
| I. Satu UC = satu fitur | Ya (`004-uc06-dashboard-map`) |
| II. Spec dulu | Ya, spec lolos RR dan PDR sebelum plan |
| III. Konvensi bahasa | Identifier Inggris (`listIncidents`, `FirmsClient`), teks UI Indonesia |
| IV. Stack | Leaflet + OSM, Haversine di `geo.ts` |
| V. Kontrak API bersama | Endpoint baru ditambahkan, endpoint lama tidak berubah |
| VI. Black Box sebagai bukti | UJ-06.01–UJ-06.12 |
| VII. Keamanan data | Nomor HP Warga hanya untuk Admin dan Operator (NFR-03) |

## Design

- `services/access.ts`: `loadViewer`, `canView` (cakupan per peran).
- `repositories/incident-repository.ts`: `IncidentQueries.list(filter, scope)`.
- `services/report-view.ts`: `listIncidents`, `getDetail`, `getPhoto`; titik perluasan untuk iterasi berikutnya (`registerIncidentEnricher`, `registerDetailExtender`) agar UC-08–UC-11 dapat menambah tanda tanpa mengubah fungsi inti.
- `services/firms-client.ts`: `fetchHotspots(bbox, days)`, `hintFor(location)`; `HOTSPOT_RADIUS_KM = 5`, `HOTSPOT_DAY_RANGE = 2`.
- `services/dashboard-stream.ts`: `open(viewer)`, `broadcast(event)`; dipanggil `ReportService.submit` setelah transaksi selesai.
- Web: `routes/dashboard` (saringan GET, tabel, peta, `EventSource`), `routes/reports/[id]` (detail), `routes/dashboard/stream` dan `routes/reports/[id]/photo` (penerus).

## Project Structure

```text
apps/api/src/{services/access.ts, services/report-view.ts, services/firms-client.ts, services/dashboard-stream.ts,
              repositories/incident-repository.ts, routes/dashboard.ts, routes/reports.ts, lib/time.ts}
apps/web/src/{lib/components/{AppHeader,LeafletMap,StatusBadge}.svelte, lib/status.ts,
              routes/dashboard/{+page.server.ts,+page.svelte,stream/+server.ts}, routes/reports/[id]/...}
tests/blackbox/{scenario.ts, firms-mock.ts, web/uc06-dashboard.test.ts}
```


## Amandemen 2026-11-30

Constitution Check ulang terhadap v2.0.0: lolos. Bagian kode yang berubah: `report-view.scopeFor`, `DashboardStream`, Dasbor web. Kontrak di `contracts/openapi.yaml` diperbarui bila menyangkut fitur ini.


## Amandemen 2026-12-02 (pembaruan langsung lewat SSE)

Constitution Check ulang: lolos (identifier bahasa Inggris, teks UI bahasa Indonesia, kontrak `GET /api/stream` hanya ditambah peristiwa baru sehingga klien lama tetap jalan, cakupan data per peran tidak berubah).

- `services/dashboard-stream.ts`: pelanggan dicatat bersama `viewer`; `broadcast` tetap; baru `notifyUnread(userIds)` (hitung `unread` per penerima yang sedang terhubung) dan `notifyAfterCommit(notificationIds)` (menunggu baris Notifikasi terlihat oleh koneksi lain, yaitu setelah transaksi selesai, lalu `notifyUnread`; menyerah setelah 10 detik bila transaksi dibatalkan). Denyut 15 detik, tajuk `no-transform` dan `X-Accel-Buffering: no`. Saat aliran terbuka langsung dikirim `notification { unread }`.
- `services/notification-service.ts`: `send` dan `notifyNewReport` memakai `RETURNING id` lalu memanggil `DashboardStream.notifyAfterCommit`; `markRead` memanggil `notifyUnread`.
- `services/verification-service.ts`: `requestFieldCheck` menyiarkan `incident-updated` setelah transaksi.
- Web: `lib/live.svelte.ts` (satu `EventSource` bersama per tab ke `/stream`, sambung ulang bertahap, status `connected`, `unread`, pelanggan per peristiwa); `routes/stream/+server.ts` (penerus); `AppHeader` memakai `unread` langsung; Dasbor, Detail Laporan, dan Notifikasi memanggil `invalidateAll` pada peristiwa yang relevan. Detail Laporan mencocokkan `incidentId` dengan `report.incident.id`.
- Uji: `tests/blackbox/uc06-stream.test.ts` (API: cakupan, notifikasi, denyut) dan tambahan di `web/uc06-dashboard.test.ts` (Detail Laporan dan jumlah Notifikasi).


## Amandemen 2026-12-02 b (cadangan tarik berkala)

- `DashboardStream`: penyangga 500 peristiwa terakhir bernomor urut (`seq`), `poll(viewer, after)`; denyut juga `event: ping`.
- Route `GET /api/stream/poll` (ADMIN, SECTOR_ADMIN); penerus web `GET /stream/poll`.
- `lib/live.svelte.ts`: pengawas 10 detik; mode `poll` tiap 5 detik; status `mode` (`sse`/`poll`), penanda tetap "Terhubung langsung" selama tarik berkala berhasil.
- Uji UJ-06.19 (API) dan UJ-06.20 (web, SSE dibuat diam dengan `page.route` agar meniru quick tunnel).
