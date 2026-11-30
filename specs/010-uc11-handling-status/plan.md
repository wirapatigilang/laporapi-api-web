# Implementation Plan: UC-11 Memulai Penanganan

**Branch**: `010-uc11-handling-status` · **Date**: 2026-11-30 (putaran ulang) · **Spec**: [spec.md](spec.md)

## Summary

Perubahan Petugas Ditugaskan → Penanganan Berlangsung oleh Petugas Polres yang ditugaskan, lewat API untuk aplikasi Android.

## Technical Context

TypeScript, Bun 1.4.4, ElysiaJS 1.4, PostgreSQL 16 (tabel `assignments`) · Uji: `bun test` (HTTP).

## Constitution Check (v2.0.0)

| Prinsip | Status |
|---|---|
| I. Satu UC = satu fitur | Ya |
| III. Konvensi bahasa | `HandlingService.start`, `ensureAssignedPoliceOfficer`; pesan Indonesia |
| V. Kontrak API bersama | Endpoint `/status` tetap, peran diganti; `/confirm`, `/depart`, `/sector-depart` (putaran pertama) dihapus |
| VI. Black Box sebagai bukti | UJ-11.01–UJ-11.06 (lapis API) |

## Design

- `services/handling-service.ts`: `update` (rute ke `start` atau resolver UC-12), `start`, `ensureAssignedPoliceOfficer` (403), `transitionError` (409), `broadcastIncident`.
- `routes/handling.ts`: `POST /api/reports/:id/status` untuk `POLICE_OFFICER`.
- Web: tombol status Petugas Instansi dihapus dari Halaman Detail Laporan (Petugas Instansi tidak memakai web lagi).
- Sequence diagram: `iconix/uc11-sequence.puml` (draf, diperbarui 2026-11-30).
