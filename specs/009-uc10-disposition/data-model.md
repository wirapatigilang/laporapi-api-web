# Data Model: UC-10 (versi 2026-11-30)

| Perubahan | Wujud |
|---|---|
| Tabel `dispatches` (migrasi 009) | dipakai sebagai Disposisi: satu baris per Instansi untuk laporan utama; kolom `confirmed_by`, `confirmed_at` tidak diisi lagi (BR-18) |
| Tabel `assignments` (migrasi 013) | baris `kind = 'POLICE_OFFICER'`; indeks unik parsial satu Petugas Polres per Kejadian |
| Enum `user_role` | nilai baru `POLICE_OFFICER` (migrasi 012) |
| Enum `activity_kind` | nilai baru `DISPOSITION_SENT` (migrasi 012) |

| Kelas | Atribut / operasi | Wujud |
|---|---|---|
| `Agency` | `list()` | `Agencies.list` |
| `Dispatch` (Disposisi) | `dispatchedAt`, `note`; `save()` | tabel `dispatches` + `DispositionQueries.forIncident` |
| `Assignment` | `kind = POLICE_OFFICER`, `assignedAt`; `save()` | tabel `assignments` |
| `DispositionService` | `dispose(admin, reportId, policeOfficerId, note?)` | `disposition-service.ts` |
| `AssignmentView` | `listAssignments(officer, filter)` | `assignment-view.ts` |

Dihapus dari putaran pertama: `DispatchService.dispatch`, `RESPONSE_LIMIT_MIN`, `isOverdue`, kegiatan `AGENCY_ADDED` (tetap di enum).
