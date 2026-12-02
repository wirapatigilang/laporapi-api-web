/**
 * DispositionService: UC-10 Mendisposisikan Laporan dan Menugaskan Petugas Polres (Admin Polres).
 * BPMN to-be: Menetapkan laporan terverifikasi → Mendisposisikan laporan ke seluruh instansi (broadcast)
 * → Menugaskan Petugas Polres [Assigned]. BR-11: disposisi selalu ke seluruh Petugas Instansi.
 */
import { sql } from "../db/client";
import { ApiError, validationError } from "../lib/errors";
import { STATUS_LABELS } from "../lib/status";
import { agencyIdsOf, IncidentCommands } from "../repositories/incident-repository";
import { StatusHistoryRepository } from "../repositories/report-repository";
import type { Viewer } from "./access";
import { registerCitizenDetailExtender } from "./citizen-view";
import { DashboardStream } from "./dashboard-stream";
import { NotificationService } from "./notification-service";
import { isUuid, registerDetailExtender } from "./report-view";
import { lockOrNotFound } from "./verification-service";

const NOTE_MAX = 500;

export interface DispositionView {
  agency: { id: string; name: string };
  dispatchedAt: Date;
  dispatchedBy: string | null;
  note: string | null;
}

export const Agencies = {
  async list() {
    return sql`SELECT id, name, type FROM agencies ORDER BY name`;
  },
};

export const PoliceOfficers = {
  /** Petugas Polres aktif beserta jumlah Kejadian aktif yang sedang ditanganinya (bahan memilih). */
  async list() {
    const officers = await sql`SELECT u.id, u.name, u.phone_number AS "phoneNumber",
        (SELECT count(*)::int FROM assignments a JOIN incidents i ON i.id = a.incident_id JOIN reports p ON p.id = i.primary_report_id
          WHERE a.officer_id = u.id AND a.kind = 'POLICE_OFFICER' AND p.current_status IN ('ASSIGNED', 'IN_PROGRESS')) AS "activeAssignments"
      FROM users u WHERE u.is_active AND u.role = 'POLICE_OFFICER' ORDER BY u.name`;
    return { officers };
  },
};

export const DispositionQueries = {
  /** Instansi penerima disposisi Kejadian (disimpan pada laporan utama). */
  async forIncident(incidentId: string): Promise<DispositionView[]> {
    const rows = await sql`SELECT a.id AS "agencyId", a.name AS "agencyName", d.dispatched_at AS "dispatchedAt", ub.name AS "dispatchedBy", d.note
      FROM dispatches d
      JOIN incidents i ON i.primary_report_id = d.report_id
      JOIN agencies a ON a.id = d.agency_id
      LEFT JOIN users ub ON ub.id = d.dispatched_by
      WHERE i.id = ${incidentId}
      ORDER BY a.name`;
    return rows.map((r: any) => ({ agency: { id: r.agencyId, name: r.agencyName }, dispatchedAt: r.dispatchedAt, dispatchedBy: r.dispatchedBy, note: r.note }));
  },

  /** Petugas Polres yang ditugaskan pada Kejadian. */
  async policeOfficer(incidentId: string): Promise<{ id: string; name: string; phoneNumber: string; assignedAt: Date; assignedBy: string | null } | null> {
    const [row] = await sql`SELECT u.id, u.name, u.phone_number AS "phoneNumber", a.assigned_at AS "assignedAt", ub.name AS "assignedBy"
      FROM assignments a JOIN users u ON u.id = a.officer_id LEFT JOIN users ub ON ub.id = a.assigned_by
      WHERE a.incident_id = ${incidentId} AND a.kind = 'POLICE_OFFICER'`;
    return row ?? null;
  },
};

export const DispositionService = {
  /** UC-10 langkah 3–6 dan alternate 3a, 3b, 4a. */
  async dispose(admin: Viewer, reportId: string, body: Record<string, unknown>) {
    const note = typeof body.note === "string" ? body.note.trim() : "";
    if (!body.policeOfficerId) throw validationError({ policeOfficerId: "Pilih Petugas Polres yang ditugaskan" });
    if (!isUuid(body.policeOfficerId)) throw validationError({ policeOfficerId: "Petugas Polres tidak dikenal" });
    if (note.length > NOTE_MAX) throw validationError({ note: `Catatan maksimal ${NOTE_MAX} karakter` });
    const [officer] = await sql`SELECT id, name FROM users WHERE id = ${body.policeOfficerId} AND role = 'POLICE_OFFICER' AND is_active`;
    if (!officer) throw validationError({ policeOfficerId: "Pilih Petugas Polres yang aktif" });
    const agencies = (await Agencies.list()) as { id: string; name: string }[];

    const result = await sql.begin(async (tx) => {
      const incident = await lockOrNotFound(tx, reportId);
      if (incident.status !== "VERIFIED") {
        throw new ApiError(409, "INVALID_STATUS",
          incident.status === "RECEIVED"
            ? "Laporan harus diverifikasi lebih dahulu"
            : `Laporan berstatus ${STATUS_LABELS[incident.status]}; disposisi hanya untuk Laporan Diverifikasi`,
          undefined, { currentStatus: incident.status });
      }
      // Disposisi ke seluruh instansi (broadcast), satu baris per instansi pada laporan utama.
      for (const a of agencies) {
        await tx`INSERT INTO dispatches (report_id, agency_id, dispatched_by, note) VALUES (${incident.primaryReportId}, ${a.id}, ${admin.id}, ${note || null})
          ON CONFLICT (report_id, agency_id) DO NOTHING`;
      }
      await StatusHistoryRepository.record(tx, {
        reportId: incident.primaryReportId, type: "ACTIVITY", status: null, activity: "DISPOSITION_SENT", actorId: admin.id,
        note: `Disposisi ke ${agencies.map((a) => a.name).join(", ")}${incident.policeSectorId ? " dan personel Polsek wilayah" : ""}${note ? `. Catatan: ${note}` : ""}`,
      });
      await tx`INSERT INTO assignments (incident_id, officer_id, kind, assigned_by) VALUES (${incident.incidentId}, ${officer.id}, 'POLICE_OFFICER', ${admin.id})`;
      const members = await IncidentCommands.applyStatus(tx, incident.incidentId, "ASSIGNED", admin.id, `Petugas Polres: ${officer.name}`);
      for (const m of NotificationService.latestPerCitizen(members)) {
        await NotificationService.send(tx, [m.reporterId], `Laporan ${m.reportNumber}: petugas ditugaskan`,
          `Petugas Polres ${officer.name} ditugaskan menangani laporan Anda, bersama instansi terkait.`, m.id);
      }
      // FR-19: Petugas Polres menerima notifikasi penugasan.
      await NotificationService.send(tx, [officer.id], `Penugasan baru: laporan ${incident.primaryReportNumber}`,
        `${admin.name} menugaskan Anda ke lokasi kejadian${note ? `. Catatan: ${note}` : ""}.`, incident.primaryReportId);
      // FR-18 (b): seluruh Petugas Instansi (termasuk personel Polsek wilayah) menerima notifikasi disposisi.
      await NotificationService.send(tx, await NotificationService.dispositionRecipients(tx, incident.policeSectorId),
        `Disposisi laporan ${incident.primaryReportNumber}`,
        `Admin Polres mendisposisikan kejadian karhutla. Petugas Polres: ${officer.name}${note ? `. Catatan: ${note}` : ""}.`, incident.primaryReportId);
      await NotificationService.send(tx, await NotificationService.sectorAdmins(tx, incident.policeSectorId),
        `Laporan ${incident.primaryReportNumber} didisposisikan`, `Petugas Polres ${officer.name} ditugaskan. Personel Polsek ikut memadamkan bersama instansi.`,
        incident.primaryReportId);
      return incident;
    });
    DashboardStream.broadcast({
      event: "incident-updated", incidentId: result.incidentId, reportId: result.primaryReportId,
      policeSectorId: result.policeSectorId, agencyIds: await agencyIdsOf(result.incidentId),
    });
    return {
      message: `Laporan didisposisikan ke ${agencies.length} instansi dan ditugaskan kepada ${officer.name}`,
      report: { id: result.primaryReportId, status: "ASSIGNED", statusLabel: STATUS_LABELS.ASSIGNED },
      policeOfficer: { id: officer.id, name: officer.name },
      dispositions: await DispositionQueries.forIncident(result.incidentId),
    };
  },
};

// Halaman Detail: instansi penerima disposisi dan Petugas Polres yang ditugaskan.
registerDetailExtender(async (viewer, report) => {
  const officer = await DispositionQueries.policeOfficer(report.incidentId);
  const showPhone = viewer.role === "ADMIN" || viewer.role === "SECTOR_ADMIN" || viewer.role === "AGENCY_OFFICER";
  return {
    dispositions: await DispositionQueries.forIncident(report.incidentId),
    policeOfficer: officer ? { ...officer, phoneNumber: showPhone ? officer.phoneNumber : null } : null,
  };
});
// FR-15 mobile: Warga melihat nama Petugas Polres yang menangani dan instansi terkait, tanpa posisi petugas.
registerCitizenDetailExtender(async (report) => {
  const officer = await DispositionQueries.policeOfficer(report.incidentId);
  const dispositions = await DispositionQueries.forIncident(report.incidentId);
  return { handlingOfficer: officer ? { name: officer.name } : null, handlingAgencies: dispositions.map((d) => ({ name: d.agency.name })) };
});
