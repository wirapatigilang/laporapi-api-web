/**
 * Cakupan data menurut peran (NFR-01): siapa boleh melihat Laporan mana.
 */
import { sql } from "../db/client";
import { ApiError } from "../lib/errors";
import type { AuthUser } from "../plugins/auth-guard";
import type { Role } from "../repositories/user-repository";

export interface Viewer {
  id: string;
  name: string;
  role: Role;
  policeSectorId: string | null;
  agencyId: string | null;
}

export async function loadViewer(user: AuthUser): Promise<Viewer> {
  const [row] = await sql`SELECT id, name, role, police_sector_id AS "policeSectorId", agency_id AS "agencyId"
    FROM users WHERE id = ${user.id}`;
  if (!row) throw new ApiError(401, "UNAUTHENTICATED", "Silakan masuk terlebih dahulu");
  return row;
}

export const forbidden = () => new ApiError(403, "FORBIDDEN", "Anda tidak memiliki akses untuk tindakan ini");
export const notFound = () => new ApiError(404, "NOT_FOUND", "Laporan tidak ditemukan");

/** Apakah pengguna boleh melihat Laporan (detail, foto). */
export async function canView(viewer: Viewer, report: { id: string; reporterId: string; policeSectorId: string | null; incidentId: string }): Promise<boolean> {
  switch (viewer.role) {
    case "ADMIN":
      return true;
    case "SECTOR_ADMIN":
      return !!report.policeSectorId && report.policeSectorId === viewer.policeSectorId;
    case "CITIZEN":
      return report.reporterId === viewer.id;
    case "POLICE_OFFICER":
      return isAssigned(report.incidentId, viewer.id);
    case "AGENCY_OFFICER":
      return canOfficerSee(viewer, report.incidentId, report.policeSectorId);
  }
}

/** Petugas (Petugas Polres atau personel Polsek) tercatat pada Penugasan Kejadian. */
export async function isAssigned(incidentId: string, officerId: string): Promise<boolean> {
  const rows = await sql`SELECT 1 FROM assignments WHERE incident_id = ${incidentId} AND officer_id = ${officerId} LIMIT 1`;
  return rows.length > 0;
}

/** Kejadian sudah didisposisikan Admin Polres (UC-10). */
export async function hasDisposition(incidentId: string): Promise<boolean> {
  const rows = await sql`SELECT 1 FROM dispatches d JOIN incidents i ON i.primary_report_id = d.report_id WHERE i.id = ${incidentId} LIMIT 1`;
  return rows.length > 0;
}

/**
 * Petugas Instansi: Kejadian yang didisposisikan ke instansinya. Personel Polsek (Petugas Instansi bersatuan Polsek)
 * juga melihat Kejadian tempat ia ditugaskan Admin Polsek, dan Kejadian di wilayah Polseknya yang sudah didisposisikan
 * atau berprioritas Darurat (siaga, UC-09 amandemen 2026-12-02 b).
 */
export async function canOfficerSee(viewer: Viewer, incidentId: string, policeSectorId: string | null): Promise<boolean> {
  if (viewer.agencyId) return isDispatchedToAgency(incidentId, viewer.agencyId);
  if (!viewer.policeSectorId) return false;
  if (await isAssigned(incidentId, viewer.id)) return true;
  if (policeSectorId !== viewer.policeSectorId) return false;
  return (await isEmergency(incidentId)) || (await hasDisposition(incidentId));
}

/** Kejadian berprioritas Darurat (ditetapkan Admin Polsek, UC-09). */
export async function isEmergency(incidentId: string): Promise<boolean> {
  const rows = await sql`SELECT 1 FROM incidents WHERE id = ${incidentId} AND priority = 'EMERGENCY' LIMIT 1`;
  return rows.length > 0;
}

/** Laporan utama Kejadian sudah didisposisikan ke Instansi ini (UC-10). */
export async function isDispatchedToAgency(incidentId: string, agencyId: string | null): Promise<boolean> {
  if (!agencyId) return false;
  const rows = await sql`SELECT 1 FROM dispatches d JOIN incidents i ON i.primary_report_id = d.report_id
    WHERE i.id = ${incidentId} AND d.agency_id = ${agencyId} LIMIT 1`;
  return rows.length > 0;
}
