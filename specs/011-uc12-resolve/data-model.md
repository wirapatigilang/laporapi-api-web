# Data Model: UC-12 (versi 2026-11-30)

| Perubahan | Wujud |
|---|---|
| Tabel `incidents` | kolom `resolved_at` (migrasi 013) |

| Kelas | Atribut / operasi | Wujud |
|---|---|---|
| `Incident` | `resolvedAt`; `markResolved()` (tiket tetap terbuka) | `IncidentCommands.markResolved` |
| `ResolutionService` | `markResolved(officer, reportId, note?)` | `resolution-service.ts` |
| `DuplicateDetectionService` | kandidat = Kejadian terbuka yang bukan `RESOLVED` | `ReportQueries.listOpen` |

Putaran pertama menutup tiket (`Incident.close()`) saat Penanganan Selesai; sekarang penutupan dipindah ke UC-13.
