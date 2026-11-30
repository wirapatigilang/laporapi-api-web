# Data Model: UC-11 (versi 2026-11-30)

Tidak ada tabel baru. Memakai `assignments` (UC-10) untuk memeriksa Petugas Polres yang ditugaskan.

| Kelas | Atribut / operasi | Wujud |
|---|---|---|
| `HandlingService` | `start(officer, reportId, note?)`, `update(officer, reportId, body)` | `handling-service.ts` |
| `Assignment` | `isAssigned(officerId, incidentId)` | `ensureAssignedPoliceOfficer` |
| `Incident` | `applyStatus(IN_PROGRESS, actorId, note)` | `IncidentCommands.applyStatus` |

Dihapus dari putaran pertama: `Dispatch.confirm()`, kegiatan `DISPATCH_CONFIRMED`, `TEAM_DEPARTED`, `SECTOR_PERSONNEL_DEPARTED` (tetap di enum agar riwayat lama terbaca).
