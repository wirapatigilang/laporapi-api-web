# Implementation Plan: UC-10 Mendisposisikan Laporan dan Menugaskan Petugas Polres

**Branch**: `009-uc10-disposition` · **Date**: 2026-11-30 (putaran ulang; putaran pertama 2026-11-25 "Meneruskan Laporan ke Instansi") · **Spec**: [spec.md](spec.md)

## Summary

Disposisi broadcast ke seluruh Instansi dan penugasan satu Petugas Polres dalam satu aksi Admin Polres; daftar tugas petugas untuk aplikasi Android.

## Technical Context

TypeScript, Bun 1.4.4, ElysiaJS 1.4, SvelteKit + Svelte 5, PostgreSQL 16 (tabel `dispatches` dari migrasi 009 dipakai ulang; tabel `assignments` dari migrasi 013) · Uji: `bun test` + Playwright.

## Constitution Check (v2.0.0)

| Prinsip | Status |
|---|---|
| I. Satu UC = satu fitur | Ya |
| III. Konvensi bahasa | `DispositionService.dispose`, `Assignment`, `DISPOSITION_SENT`; teks UI Indonesia |
| V. Kontrak API bersama | `/dispatches` dihapus; `/disposition`, `/api/police-officers`, `/api/assignments` baru; dicatat di contracts |
| VI. Black Box sebagai bukti | UJ-10.01–UJ-10.07 |
| VII. Keamanan | `dispose` hanya `ADMIN`; `assignments` hanya `POLICE_OFFICER`, `AGENCY_OFFICER` |

## Design

- `services/disposition-service.ts`: `Agencies.list`, `PoliceOfficers.list` (dengan jumlah tugas aktif), `DispositionQueries`, `DispositionService.dispose`; penambah detail petugas (`dispositions`, `policeOfficer`) dan detail Warga (`handlingOfficer`, `handlingAgencies`).
- `services/assignment-view.ts`: `listAssignments` (sumber penugasan atau disposisi, `withdrawn`, `canUpdateStatus`).
- `services/access.ts`: `canView` untuk `POLICE_OFFICER` (ditugaskan) dan `AGENCY_OFFICER` (disposisi ke Instansinya, atau personel Polsek yang ditugaskan / Polsek-nya menerima disposisi).
- `routes/disposition.ts`: `GET /api/agencies`, `GET /api/assignments`, `GET /api/police-officers`, `POST /api/reports/:id/disposition`.
- Web `routes/reports/[id]`: tombol Disposisi, `dispose-dialog` (daftar Instansi penerima, pilihan Petugas Polres, catatan), kartu Penugasan dan Disposisi.
- Sequence diagram: `iconix/uc10-sequence.puml` (draf, diperbarui 2026-11-30).
