# Data Model: UC-09 (versi 2026-11-30)

Migrasi `012_mobile_v07_enums.sql` dan `013_priority_assignments_closure.sql`:

| Perubahan | Wujud |
|---|---|
| Enum `user_role` | `SECTOR_OPERATOR` diganti nama menjadi `SECTOR_ADMIN` |
| Enum baru `incident_priority` | `EMERGENCY`, `NON_EMERGENCY` |
| Enum baru `assignment_kind` | `POLICE_OFFICER`, `SECTOR_PERSONNEL` |
| Enum `activity_kind` | nilai baru `PRIORITY_SET`, `SECTOR_PERSONNEL_ASSIGNED`, `SECTOR_PERSONNEL_WITHDRAWN` |
| Tabel `incidents` | kolom `priority`, `priority_set_by`, `priority_set_at` |
| Tabel baru `assignments` | `id`, `incident_id`, `officer_id`, `kind`, `assigned_by`, `assigned_at`, `withdrawn_by`, `withdrawn_at`; UNIQUE (`incident_id`, `officer_id`) |
| Batasan `users` | `AGENCY_OFFICER` wajib tepat satu dari `agency_id` atau `police_sector_id` (personel Polsek) |

| Kelas | Atribut / operasi | Wujud |
|---|---|---|
| `Incident` | `priority`, `prioritySetAt`, `prioritySetBy` | tabel `incidents` |
| `Assignment` | `kind`, `assignedAt`, `withdrawnAt`; `save()`, `withdraw()` | tabel `assignments` |
| `SectorPriorityService` | `setPriority(admin, reportId, priority, note?)`, `assignPersonnel(admin, reportId, officerIds)`, `withdrawPersonnel(admin, reportId, note?)`, `listPersonnel(admin)` | `priority-service.ts` |

Kelas `StandbyService` dan kegiatan `SECTOR_STANDBY` (putaran pertama) tidak dipakai lagi.
