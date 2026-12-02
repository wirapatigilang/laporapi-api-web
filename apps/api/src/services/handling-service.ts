/**
 * HandlingService: UC-11 Memulai Penanganan (Petugas Polres). BR-06: In Progress (saat tiba di lokasi)
 * hanya diubah Petugas Polres yang ditugaskan; Admin Polsek dan Petugas Instansi tidak mengubah status.
 */
import { sql } from "../db/client";
import { ApiError, validationError } from "../lib/errors";
import { isReportStatus, ReportStatusRules, STATUS_LABELS, type ReportStatus } from "../lib/status";
import { agencyIdsOf, IncidentCommands, type LockedIncident } from "../repositories/incident-repository";
import { forbidden, type Viewer } from "./access";
import { DashboardStream } from "./dashboard-stream";
import { NotificationService } from "./notification-service";
import { lockOrNotFound } from "./verification-service";

const NOTE_MAX = 500;

/** Penyelesaian (UC-12) didaftarkan oleh ResolutionService agar `nextStatus = RESOLVED` memakai aturan yang sama. */
type Resolver = (officer: Viewer, reportId: string, note: string | null) => Promise<unknown>;
let resolver: Resolver | null = null;
export const registerResolver = (r: Resolver) => (resolver = r);

export const transitionError = (from: ReportStatus, to: ReportStatus) =>
  new ApiError(409, "INVALID_TRANSITION",
    ReportStatusRules.isFinal(from)
      ? `Laporan sudah berstatus akhir (${STATUS_LABELS[from]})`
      : `Status hanya boleh maju satu tahap: dari ${STATUS_LABELS[from]} ke ${STATUS_LABELS[ReportStatusRules.next(from)!]}, bukan ${STATUS_LABELS[to]}`,
    undefined, { currentStatus: from, currentStatusLabel: STATUS_LABELS[from] });

/** Petugas Polres yang ditugaskan pada Kejadian (403 bila bukan). */
export async function ensureAssignedPoliceOfficer(tx: Parameters<typeof IncidentCommands.members>[0], user: Viewer, incident: LockedIncident) {
  if (user.role !== "POLICE_OFFICER") throw forbidden();
  const [row] = await tx`SELECT 1 FROM assignments WHERE incident_id = ${incident.incidentId} AND officer_id = ${user.id} AND kind = 'POLICE_OFFICER'`;
  if (!row) throw new ApiError(403, "NOT_ASSIGNED", "Anda bukan Petugas Polres yang ditugaskan pada laporan ini");
}

export async function broadcastIncident(incident: LockedIncident) {
  DashboardStream.broadcast({
    event: "incident-updated", incidentId: incident.incidentId, reportId: incident.primaryReportId,
    policeSectorId: incident.policeSectorId, agencyIds: await agencyIdsOf(incident.incidentId),
  });
}

export const HandlingService = {
  /** `POST /api/reports/:id/status {nextStatus, note?}`: IN_PROGRESS (UC-11) atau RESOLVED (UC-12). */
  async update(user: Viewer, reportId: string, body: Record<string, unknown>) {
    if (user.role !== "POLICE_OFFICER") throw forbidden();
    const note = typeof body.note === "string" && body.note.trim() ? body.note.trim() : null;
    if (note && note.length > NOTE_MAX) throw validationError({ note: `Catatan maksimal ${NOTE_MAX} karakter` });
    if (!isReportStatus(body.nextStatus)) throw validationError({ nextStatus: "Status tidak dikenal" });
    const next = body.nextStatus as ReportStatus;
    if (next === "RESOLVED" && resolver) return resolver(user, reportId, note);
    if (next !== "IN_PROGRESS") throw validationError({ nextStatus: "Petugas Polres hanya mengubah status menjadi Penanganan Berlangsung atau Penanganan Selesai" });
    return this.start(user, reportId, note);
  },

  /** UC-11 langkah 2–5: Petugas Ditugaskan → Penanganan Berlangsung saat tiba di lokasi. */
  async start(user: Viewer, reportId: string, note: string | null) {
    const result = await sql.begin(async (tx) => {
      const incident = await lockOrNotFound(tx, reportId);
      // Urutan pemeriksaan: hak atas Laporan (403) → maju satu tahap (409).
      await ensureAssignedPoliceOfficer(tx, user, incident);
      if (!ReportStatusRules.canTransitionTo(incident.status, "IN_PROGRESS")) throw transitionError(incident.status, "IN_PROGRESS");
      const members = await IncidentCommands.applyStatus(tx, incident.incidentId, "IN_PROGRESS", user.id, note);
      for (const m of NotificationService.latestPerCitizen(members)) {
        await NotificationService.send(tx, [m.reporterId], `Laporan ${m.reportNumber}: penanganan berlangsung`,
          `Petugas Polres ${user.name} sudah di lokasi dan pemadaman api dimulai.`, m.id);
      }
      const staff = [...(await NotificationService.admins(tx)), ...(await NotificationService.sectorAdmins(tx, incident.policeSectorId))];
      await NotificationService.send(tx, staff, `Laporan ${incident.primaryReportNumber}: penanganan berlangsung`,
        `${user.name} (Petugas Polres) memulai pemadaman${note ? `. Catatan: ${note}` : ""}.`, incident.primaryReportId);
      return incident;
    });
    await broadcastIncident(result);
    return { message: "Status menjadi Penanganan Berlangsung", report: { id: result.primaryReportId, status: "IN_PROGRESS", statusLabel: STATUS_LABELS.IN_PROGRESS } };
  },
};
