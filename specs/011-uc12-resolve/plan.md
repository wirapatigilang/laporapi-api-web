# Implementation Plan: UC-12 Menyelesaikan Pemadaman

**Branch**: `011-uc12-resolve` · **Date**: 2026-11-30 (putaran ulang) · **Spec**: [spec.md](spec.md)

## Summary

Penanganan Berlangsung → Penanganan Selesai oleh Petugas Polres, tanpa menutup tiket; dasar batas konfirmasi Warga 72 jam.

## Technical Context

TypeScript, Bun 1.4.4, ElysiaJS 1.4, PostgreSQL 16 (kolom `incidents.resolved_at`, migrasi 013) · Uji: `bun test` (HTTP) + Playwright (tampilan web).

## Constitution Check (v2.0.0)

| Prinsip | Status |
|---|---|
| I. Satu UC = satu fitur | Ya |
| III. Konvensi bahasa | `ResolutionService.markResolved`, `IncidentCommands.markResolved` |
| V. Kontrak API bersama | `/resolve` tetap, peran diganti `POLICE_OFFICER`; tiket tidak ditutup (perubahan perilaku dicatat) |
| VI. Black Box sebagai bukti | UJ-12.01–UJ-12.05 |

## Design

- `services/resolution-service.ts`: `markResolved` (memakai `ensureAssignedPoliceOfficer`, `transitionError`), mendaftar diri sebagai resolver `/status`.
- `repositories/incident-repository.ts`: `markResolved(tx, id)` mengisi `resolved_at`.
- `repositories/report-repository.ts`: `listOpen` mengecualikan Kejadian berstatus `RESOLVED` (P-15).
- Web: tombol Nyatakan Selesai dan dialognya dihapus; kartu Penugasan menampilkan `close-deadline`.
- Sequence diagram: `iconix/uc12-sequence.puml` (draf, diperbarui 2026-11-30).
