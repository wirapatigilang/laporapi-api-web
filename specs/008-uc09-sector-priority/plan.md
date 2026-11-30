# Implementation Plan: UC-09 Menetapkan Prioritas dan Mengerahkan Personel Polsek

**Branch**: `008-uc09-sector-priority` · **Date**: 2026-11-30 (putaran ulang; putaran pertama 2026-11-25 "Menyiagakan Personel Polsek") · **Spec**: [spec.md](spec.md)

## Summary

Prioritas Darurat/Tidak Darurat pada Kejadian, Penugasan personel Polsek sebelum verifikasi pada kejadian Darurat, penarikan setelah ditolak, dan panel Admin Polsek di Halaman Detail Laporan.

## Technical Context

TypeScript, Bun 1.4.4, ElysiaJS 1.4, SvelteKit + Svelte 5, PostgreSQL 16 (migrasi `012_mobile_v07_enums.sql`, `013_priority_assignments_closure.sql`) · Uji: `bun test` + Playwright.

## Constitution Check (v2.0.0)

| Prinsip | Status |
|---|---|
| I. Satu UC = satu fitur | Ya (UC-09 versi 2026-11-30) |
| III. Konvensi bahasa | `SectorPriorityService`, `IncidentPriority`, `Assignment`; teks UI Indonesia |
| V. Kontrak API bersama | Endpoint `/standby` dihapus, diganti `/priority`, `/sector-personnel`, `/sector-personnel/withdraw`; dicatat di contracts dan dokumentasi API |
| VI. Black Box sebagai bukti | UJ-09.01–UJ-09.06 |
| VII. Keamanan | Hanya `SECTOR_ADMIN` wilayah sendiri |

## Design

- `services/priority-service.ts`: `SectorPriorityService.listPersonnel`, `setPriority`, `assignPersonnel`, `withdrawPersonnel`; penambah daftar (`priorityLabel`, `sectorPersonnelDeployed`) dan detail (`priority`, `sectorPersonnel`).
- `routes/sector.ts`: empat endpoint di atas.
- `services/rejection-service.ts` (UC-08): Notifikasi ke Admin Polsek menyebut jumlah personel yang masih dikerahkan.
- Web `routes/reports/[id]`: grup "Kondisi darurat" (Darurat / Tidak Darurat), "Personel Polsek" (Tugaskan / Tarik), dialog konfirmasi masing-masing; tanda `priority-flag`, `personnel-flag`; Dasbor `flag-emergency`, `flag-non-emergency`, `flag-personnel`.
- Sequence diagram: `iconix/uc09-sequence.puml` (draf, diperbarui 2026-11-30).
