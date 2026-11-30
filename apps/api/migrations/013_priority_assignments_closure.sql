-- Penyelarasan dengan requirement mobile v0.7 dan BPMN to-be terbaru (30 November 2026), bagian 2.

-- Personel Polsek memakai peran Petugas Instansi (AGENCY_OFFICER) dengan Polsek sebagai satuannya.
ALTER TABLE users DROP CONSTRAINT users_officer_has_agency;
ALTER TABLE users ADD CONSTRAINT users_officer_has_unit
  CHECK (role <> 'AGENCY_OFFICER' OR (agency_id IS NOT NULL) <> (police_sector_id IS NOT NULL));

-- Prioritas melekat pada Kejadian (BR-08), ditetapkan Admin Polsek.
ALTER TABLE incidents
  ADD COLUMN priority incident_priority,
  ADD COLUMN priority_set_by uuid REFERENCES users(id),
  ADD COLUMN priority_set_at timestamptz,
  -- Dasar batas 3 hari penutupan otomatis (BR-16).
  ADD COLUMN resolved_at timestamptz;

-- Penugasan: Petugas Polres oleh Admin Polres (UC-10), personel Polsek oleh Admin Polsek (UC-09, dapat ditarik).
CREATE TABLE assignments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id  uuid NOT NULL REFERENCES incidents(id),
  officer_id   uuid NOT NULL REFERENCES users(id),
  kind         assignment_kind NOT NULL,
  assigned_by  uuid NOT NULL REFERENCES users(id),
  assigned_at  timestamptz NOT NULL DEFAULT clock_timestamp(),
  withdrawn_by uuid REFERENCES users(id),
  withdrawn_at timestamptz,
  CONSTRAINT assignments_unique_officer UNIQUE (incident_id, officer_id)
);
-- Asumsi P-09 dokumen mobile: satu Petugas Polres per Kejadian.
CREATE UNIQUE INDEX assignments_one_police_officer ON assignments (incident_id) WHERE kind = 'POLICE_OFFICER';
CREATE INDEX assignments_officer_idx ON assignments (officer_id);
