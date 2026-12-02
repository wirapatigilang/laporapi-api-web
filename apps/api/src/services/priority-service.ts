/**
 * SectorPriorityService: UC-09 Menetapkan Prioritas dan Mengerahkan Personel Polsek (Admin Polsek).
 * BPMN to-be lane Admin Polsek: mengecek kondisi darurat → prioritas Darurat/Tidak Darurat →
 * (Darurat) menugaskan personel Polsek ke lokasi → (laporan ditolak) menarik personel Polsek.
 */
import type { SQL } from "bun";
import { sql } from "../db/client";
import { isPriority, PRIORITY_LABELS, type Priority } from "../lib/activity";
import { ApiError, validationError } from "../lib/errors";
import { STATUS_LABELS } from "../lib/status";
import type { LockedIncident } from "../repositories/incident-repository";
import { StatusHistoryRepository } from "../repositories/report-repository";
import { forbidden, type Viewer } from "./access";
import { DashboardStream } from "./dashboard-stream";
import { NotificationService } from "./notification-service";
import { isUuid, registerDetailExtender, registerIncidentEnricher } from "./report-view";
import { lockOrNotFound } from "./verification-service";

const NOTE_MAX = 500;

function noteOf(body: Record<string, unknown>): string {
  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (note.length > NOTE_MAX) throw validationError({ note: `Catatan maksimal ${NOTE_MAX} karakter` });
  return note;
}

/** Hanya Kejadian di wilayah Polsek milik Admin Polsek. */
function ensureOwnSector(admin: Viewer, incident: LockedIncident) {
  if (!incident.policeSectorId || incident.policeSectorId !== admin.policeSectorId) throw forbidden();
}

/** Prioritas dan penugasan personel hanya saat Laporan Diterima (BR-08, BR-10: sebelum verifikasi). */
function ensureReceived(incident: LockedIncident) {
  if (incident.status !== "RECEIVED") {
    throw new ApiError(409, "NOT_RECEIVED", `Laporan berstatus ${STATUS_LABELS[incident.status]}; prioritas dan personel Polsek hanya diatur saat Laporan Diterima`, undefined, {
      currentStatus: incident.status,
    });
  }
}

const broadcast = (incident: LockedIncident) =>
  DashboardStream.broadcast({ event: "incident-updated", incidentId: incident.incidentId, reportId: incident.primaryReportId, policeSectorId: incident.policeSectorId });

export interface SectorPersonnel {
  id: string;
  name: string;
  phoneNumber: string;
  assignedAt: Date;
  assignedBy: string | null;
  withdrawnAt: Date | null;
}

async function personnelOf(incidentId: string, db: SQL = sql): Promise<SectorPersonnel[]> {
  return db`SELECT u.id, u.name, u.phone_number AS "phoneNumber", a.assigned_at AS "assignedAt", ub.name AS "assignedBy", a.withdrawn_at AS "withdrawnAt"
    FROM assignments a JOIN users u ON u.id = a.officer_id LEFT JOIN users ub ON ub.id = a.assigned_by
    WHERE a.incident_id = ${incidentId} AND a.kind = 'SECTOR_PERSONNEL'
    ORDER BY a.assigned_at, u.name`;
}

export const SectorPriorityService = {
  /** Daftar personel Polsek (Petugas Instansi bersatuan Polsek) milik Admin Polsek, untuk dipilih. */
  async listPersonnel(admin: Viewer) {
    const personnel = await sql`SELECT id, name, phone_number AS "phoneNumber" FROM users
      WHERE is_active AND role = 'AGENCY_OFFICER' AND police_sector_id = ${admin.policeSectorId} ORDER BY name`;
    return { personnel };
  },

  /** Langkah 2–4: menetapkan atau mengganti prioritas selama Laporan Diterima. */
  async setPriority(admin: Viewer, reportId: string, body: Record<string, unknown>) {
    if (!isPriority(body.priority)) throw validationError({ priority: "Pilih prioritas Darurat atau Tidak Darurat" });
    const priority = body.priority as Priority;
    const note = noteOf(body);
    const result = await sql.begin(async (tx) => {
      const incident = await lockOrNotFound(tx, reportId);
      ensureOwnSector(admin, incident);
      ensureReceived(incident);
      await tx`UPDATE incidents SET priority = ${priority}, priority_set_by = ${admin.id}, priority_set_at = clock_timestamp() WHERE id = ${incident.incidentId}`;
      await StatusHistoryRepository.record(tx, {
        reportId: incident.primaryReportId, type: "ACTIVITY", status: null, activity: "PRIORITY_SET", actorId: admin.id,
        note: note ? `${PRIORITY_LABELS[priority]}. ${note}` : PRIORITY_LABELS[priority],
      });
      // Prioritas menjadi bahan pertimbangan Admin Polres saat verifikasi (BR-08).
      await NotificationService.send(tx, await NotificationService.admins(tx),
        `Prioritas laporan ${incident.primaryReportNumber}: ${PRIORITY_LABELS[priority]}`,
        `${admin.name} menetapkan prioritas ${PRIORITY_LABELS[priority]}${note ? `. Catatan: ${note}` : ""}.`, incident.primaryReportId);
      // Amandemen 2026-12-02 (b): saat menjadi Darurat, seluruh personel Polsek wilayah diberi tahu (dan menerima push) agar bersiap.
      if (priority === "EMERGENCY" && incident.priority !== "EMERGENCY") {
        await NotificationService.send(tx, await NotificationService.sectorPersonnel(tx, incident.policeSectorId),
          `Siaga darurat: laporan ${incident.primaryReportNumber}`,
          `${admin.name} menetapkan kejadian karhutla di wilayah Polsek Anda sebagai Darurat${note ? `. Catatan: ${note}` : ""}. Bersiap bila ditugaskan ke lokasi.`,
          incident.primaryReportId);
      }
      return incident;
    });
    broadcast(result);
    return { message: `Prioritas ditetapkan: ${PRIORITY_LABELS[priority]}`, priority, priorityLabel: PRIORITY_LABELS[priority] };
  },

  /** Langkah 5–7: menugaskan personel Polsek ke lokasi pada Kejadian Darurat, sebelum verifikasi (BR-10). */
  async assignPersonnel(admin: Viewer, reportId: string, body: Record<string, unknown>) {
    const raw = Array.isArray(body.officerIds) ? body.officerIds : [];
    const officerIds = [...new Set(raw.filter((x): x is string => typeof x === "string" && x.length > 0))];
    if (officerIds.length === 0) throw validationError({ officerIds: "Pilih minimal satu personel Polsek" });
    if (!officerIds.every(isUuid)) throw validationError({ officerIds: "Personel tidak dikenal" });
    const note = noteOf(body);
    const officers = await sql`SELECT id, name FROM users WHERE id IN ${sql(officerIds)} AND is_active
      AND role = 'AGENCY_OFFICER' AND police_sector_id = ${admin.policeSectorId}`;
    if (officers.length !== officerIds.length) throw validationError({ officerIds: "Personel harus personel aktif Polsek Anda" });

    const result = await sql.begin(async (tx) => {
      const incident = await lockOrNotFound(tx, reportId);
      ensureOwnSector(admin, incident);
      ensureReceived(incident);
      if (incident.priority !== "EMERGENCY") {
        throw new ApiError(409, "NOT_EMERGENCY", "Personel Polsek hanya ditugaskan sebelum verifikasi pada kejadian berprioritas Darurat");
      }
      const existing = new Set((await tx`SELECT officer_id FROM assignments WHERE incident_id = ${incident.incidentId}`).map((r: { officer_id: string }) => r.officer_id));
      const added = (officers as { id: string; name: string }[]).filter((o) => !existing.has(o.id));
      if (added.length === 0) throw new ApiError(409, "ALREADY_ASSIGNED", "Personel yang dipilih sudah ditugaskan");
      for (const o of added) {
        await tx`INSERT INTO assignments (incident_id, officer_id, kind, assigned_by) VALUES (${incident.incidentId}, ${o.id}, 'SECTOR_PERSONNEL', ${admin.id})`;
      }
      const names = added.map((o) => o.name).join(", ");
      await StatusHistoryRepository.record(tx, {
        reportId: incident.primaryReportId, type: "ACTIVITY", status: null, activity: "SECTOR_PERSONNEL_ASSIGNED", actorId: admin.id,
        note: `${names}${note ? `. Catatan: ${note}` : ""}`,
      });
      // FR-18 (a): personel Polsek menerima notifikasi penugasan.
      await NotificationService.send(tx, added.map((o) => o.id), `Penugasan darurat: laporan ${incident.primaryReportNumber}`,
        `${admin.name} menugaskan Anda ke lokasi kejadian darurat${note ? `. Catatan: ${note}` : ""}.`, incident.primaryReportId);
      await NotificationService.send(tx, await NotificationService.admins(tx), `Personel Polsek dikerahkan: laporan ${incident.primaryReportNumber}`,
        `${admin.name} menugaskan ${names} ke lokasi.`, incident.primaryReportId);
      return { incident, added };
    });
    broadcast(result.incident);
    return { message: `Personel Polsek ditugaskan: ${result.added.map((o) => o.name).join(", ")}`, sectorPersonnel: await personnelOf(result.incident.incidentId) };
  },

  /** Alternate: laporan ditolak, personel Polsek yang dikerahkan ditarik (BPMN "Menarik personel Polsek"). */
  async withdrawPersonnel(admin: Viewer, reportId: string, body: Record<string, unknown>) {
    const note = noteOf(body);
    const result = await sql.begin(async (tx) => {
      const incident = await lockOrNotFound(tx, reportId);
      ensureOwnSector(admin, incident);
      if (incident.status !== "REJECTED") {
        throw new ApiError(409, "NOT_REJECTED", "Personel Polsek hanya ditarik bila laporan ditolak", undefined, { currentStatus: incident.status });
      }
      const active = await tx`SELECT a.id, u.id AS "officerId", u.name FROM assignments a JOIN users u ON u.id = a.officer_id
        WHERE a.incident_id = ${incident.incidentId} AND a.kind = 'SECTOR_PERSONNEL' AND a.withdrawn_at IS NULL FOR UPDATE OF a`;
      if (active.length === 0) throw new ApiError(409, "NO_ACTIVE_PERSONNEL", "Tidak ada personel Polsek yang sedang dikerahkan");
      await tx`UPDATE assignments SET withdrawn_at = clock_timestamp(), withdrawn_by = ${admin.id} WHERE id IN ${tx(active.map((a: { id: string }) => a.id))}`;
      const names = active.map((a: { name: string }) => a.name).join(", ");
      await StatusHistoryRepository.record(tx, {
        reportId: incident.primaryReportId, type: "ACTIVITY", status: null, activity: "SECTOR_PERSONNEL_WITHDRAWN", actorId: admin.id,
        note: `${names}${note ? `. Catatan: ${note}` : ""}`,
      });
      // FR-18 (c): personel Polsek menerima notifikasi penarikan.
      await NotificationService.send(tx, active.map((a: { officerId: string }) => a.officerId), `Penarikan personel: laporan ${incident.primaryReportNumber}`,
        `Laporan ditolak Admin Polres. ${admin.name} menarik Anda dari lokasi${note ? `. Catatan: ${note}` : ""}.`, incident.primaryReportId);
      return { incident, count: active.length };
    });
    broadcast(result.incident);
    return { message: `${result.count} personel Polsek ditarik`, sectorPersonnel: await personnelOf(result.incident.incidentId) };
  },
};

// Dasbor: prioritas Kejadian dan tanda personel Polsek dikerahkan.
registerIncidentEnricher(async (_viewer, rows) => {
  if (rows.length === 0) return new Map();
  const deployed = new Set((await sql`SELECT DISTINCT incident_id FROM assignments
    WHERE kind = 'SECTOR_PERSONNEL' AND withdrawn_at IS NULL AND incident_id IN ${sql(rows.map((r) => r.incidentId))}`).map((r: { incident_id: string }) => r.incident_id));
  return new Map(rows.map((r) => [r.incidentId, { priorityLabel: r.priority ? PRIORITY_LABELS[r.priority] : null, sectorPersonnelDeployed: deployed.has(r.incidentId) }]));
});

// Halaman Detail: prioritas (dengan penetapnya) dan personel Polsek.
registerDetailExtender(async (viewer, report) => {
  const [row] = await sql`SELECT i.priority, i.priority_set_at AS "setAt", u.name AS "setBy"
    FROM incidents i LEFT JOIN users u ON u.id = i.priority_set_by WHERE i.id = ${report.incidentId}`;
  const priority = row?.priority
    ? { value: row.priority as Priority, label: PRIORITY_LABELS[row.priority as Priority], setAt: row.setAt, setBy: row.setBy }
    : null;
  const personnel = await personnelOf(report.incidentId);
  const showPhone = viewer.role === "ADMIN" || viewer.role === "SECTOR_ADMIN";
  return { priority, sectorPersonnel: personnel.map((p) => ({ ...p, phoneNumber: showPhone ? p.phoneNumber : null })) };
});

