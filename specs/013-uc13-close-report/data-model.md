# Data Model: UC-13

| Perubahan | Wujud |
|---|---|
| Enum `report_status` | nilai baru `CLOSED` (migrasi 012) |
| Tabel `incidents` | `resolved_at` (migrasi 013); `is_open = false`, `closed_at` diisi saat Laporan Ditutup |
| `status_histories.actor_id` | boleh kosong untuk perubahan oleh Sistem |

| Kelas | Atribut / operasi | Wujud |
|---|---|---|
| `ReportStatus` | `CLOSED`; `canTransitionTo(RESOLVED, CLOSED)`; `isFinal` | `lib/status.ts` |
| `Incident` | `resolvedAt`; `close()` | `IncidentCommands.close` |
| `ClosureService` | `close(citizen, reportId)`, `autoCloseExpired()` | `closure-service.ts` |
| `AutoCloseJob` | `start(intervalMs = 60000)` | `startAutoCloseJob` |
| Konstanta | `AUTO_CLOSE_HOURS = 72`, `AUTO_CLOSE_NOTE` | `closure-service.ts` |

Draf 26 Nov (`Incident.reopen()`, `Report.resolvedAt`, `reject-closure`) tidak dipakai.
