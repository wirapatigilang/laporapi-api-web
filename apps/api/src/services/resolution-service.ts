/**
 * ResolutionService: UC-12 Menyelesaikan Pemadaman (Petugas Polres).
 * BPMN to-be: "Menyelesaikan pemadaman api [Resolved]" lalu permintaan konfirmasi selesai ke Warga.
 * Resolved belum menutup tiket (BR-07); batas konfirmasi 3 hari dihitung dari `incidents.resolved_at` (BR-16).
 */
import { sql } from "../db/client";
import { STATUS_LABELS } from "../lib/status";
import { IncidentCommands } from "../repositories/incident-repository";
import type { Viewer } from "./access";
import { AUTO_CLOSE_HOURS } from "./closure-service";
import { broadcastIncident, ensureAssignedPoliceOfficer, registerResolver, transitionError } from "./handling-service";
import { NotificationService } from "./notification-service";
import { lockOrNotFound } from "./verification-service";

export const ResolutionService = {
  /** UC-12 langkah 2–5 dan alternate 1a, 1b. */
  async markResolved(officer: Viewer, reportId: string, note: string | null = null) {
    const result = await sql.begin(async (tx) => {
      const incident = await lockOrNotFound(tx, reportId);
      await ensureAssignedPoliceOfficer(tx, officer, incident);
      if (incident.status !== "IN_PROGRESS") throw transitionError(incident.status, "RESOLVED");
      const members = await IncidentCommands.applyStatus(tx, incident.incidentId, "RESOLVED", officer.id, note);
      await IncidentCommands.markResolved(tx, incident.incidentId);
      for (const m of NotificationService.latestPerCitizen(members)) {
        // FR-17 mobile: permintaan konfirmasi selesai kepada Warga.
        await NotificationService.send(tx, [m.reporterId], `Laporan ${m.reportNumber}: pemadaman selesai, mohon konfirmasi`,
          `Petugas Polres ${officer.name} menyatakan pemadaman selesai. Nyatakan pemadaman selesai di aplikasi bila api sudah padam. Tanpa konfirmasi dalam ${AUTO_CLOSE_HOURS / 24} hari, laporan ditutup otomatis.`, m.id);
      }
      const staff = [
        ...(await NotificationService.admins(tx)),
        ...(await NotificationService.sectorAdmins(tx, incident.policeSectorId)),
        ...(await NotificationService.dispositionRecipients(tx, incident.policeSectorId)),
        ...(await NotificationService.assignedOfficers(tx, incident.incidentId, "SECTOR_PERSONNEL")),
      ].filter((id) => id !== officer.id);
      await NotificationService.send(tx, staff, `Laporan ${incident.primaryReportNumber}: pemadaman selesai`,
        `Pemadaman dinyatakan selesai oleh ${officer.name} (Petugas Polres)${note ? `. Catatan: ${note}` : ""}. Menunggu konfirmasi Warga.`, incident.primaryReportId);
      return incident;
    });
    await broadcastIncident(result);
    return { message: "Penanganan selesai, menunggu konfirmasi Warga", report: { id: result.primaryReportId, status: "RESOLVED", statusLabel: STATUS_LABELS.RESOLVED } };
  },
};

// `POST /api/reports/:id/status {nextStatus: RESOLVED}` memakai aturan yang sama.
registerResolver((officer, reportId, note) => ResolutionService.markResolved(officer, reportId, note));
