# Implementation Plan: UC-13 Menyatakan Pemadaman Selesai

**Branch**: `013-uc13-close-report` · **Date**: 2026-11-30 · **Spec**: [spec.md](spec.md)

## Summary

Status ketujuh `CLOSED`: penutupan oleh Warga lewat API dan penutupan otomatis 72 jam setelah Penanganan Selesai.

## Technical Context

TypeScript, Bun 1.4.4, ElysiaJS 1.4, PostgreSQL 16 (nilai enum `CLOSED` di migrasi 012; `incidents.resolved_at` di migrasi 013) · Uji: `bun test` (HTTP) + Playwright.

## Constitution Check (v2.0.0)

| Prinsip | Status |
|---|---|
| I. Satu UC = satu fitur | Ya (UC-13 tambahan sejak 26 Nov) |
| III. Konvensi bahasa | `ClosureService`, `AutoCloseJob`, `AUTO_CLOSE_HOURS`; pesan Indonesia |
| V. Kontrak API bersama | Status `CLOSED` baru; endpoint `/close`; prinsip V diubah (v2.0.0) |
| VI. Black Box sebagai bukti | UJ-13.01–UJ-13.08 (nilai batas 72 jam) |

## Design

- `services/closure-service.ts`: `ClosureService.close`, `autoCloseExpired`, `startAutoCloseJob` (tiap 1 menit), pendaftaran `registerBeforeRead` agar penutupan jatuh tempo dijalankan sebelum Laporan dibaca; penambah detail Warga dan petugas.
- `services/report-view.ts`: kait `registerBeforeRead`/`runBeforeRead` (menghindari impor melingkar).
- `lib/status.ts`: `CLOSED` "Laporan Ditutup", `isFinal` = `REJECTED`/`CLOSED`.
- `routes/handling.ts`: `POST /api/reports/:id/close` untuk `CITIZEN`; `index.ts` memulai `startAutoCloseJob()`.
- Web: label dan warna `#495057` untuk Laporan Ditutup; batas konfirmasi `close-deadline` selama Penanganan Selesai.
- Sequence diagram: `iconix/uc13-sequence.puml` (draf, diperbarui 2026-11-30).
