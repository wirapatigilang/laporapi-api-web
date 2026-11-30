-- Penyelarasan dengan requirement mobile v0.7 dan BPMN to-be terbaru (30 November 2026), bagian 1:
-- nilai enum baru dipisah dari pemakaiannya karena nilai hasil ADD VALUE baru dapat dipakai setelah commit.
-- Operator Polsek menjadi Admin Polsek; peran baru Petugas Polres.
ALTER TYPE user_role RENAME VALUE 'SECTOR_OPERATOR' TO 'SECTOR_ADMIN';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'POLICE_OFFICER';
-- Status ketujuh: Laporan Ditutup (UC-13).
ALTER TYPE report_status ADD VALUE IF NOT EXISTS 'CLOSED';
-- Kegiatan baru (UC-09): prioritas dan penugasan atau penarikan personel Polsek; (UC-10) disposisi.
ALTER TYPE activity_kind ADD VALUE IF NOT EXISTS 'PRIORITY_SET';
ALTER TYPE activity_kind ADD VALUE IF NOT EXISTS 'SECTOR_PERSONNEL_ASSIGNED';
ALTER TYPE activity_kind ADD VALUE IF NOT EXISTS 'SECTOR_PERSONNEL_WITHDRAWN';
ALTER TYPE activity_kind ADD VALUE IF NOT EXISTS 'DISPOSITION_SENT';
CREATE TYPE incident_priority AS ENUM ('EMERGENCY', 'NON_EMERGENCY');
CREATE TYPE assignment_kind AS ENUM ('POLICE_OFFICER', 'SECTOR_PERSONNEL');
