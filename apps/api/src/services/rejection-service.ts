/**
 * RejectionService: UC-08 Menolak Laporan.
 */
import { sql } from "../db/client";
import { validationError, type FieldErrors } from "../lib/errors";
import { STATUS_LABELS } from "../lib/status";
import { agencyIdsOf, IncidentCommands } from "../repositories/incident-repository";
import type { Viewer } from "./access";
import { DashboardStream } from "./dashboard-stream";
import { NotificationService } from "./notification-service";
import { isUuid, registerDetailExtender } from "./report-view";
import { alreadyProcessed, lockOrNotFound } from "./verification-service";

const NOTE_MAX = 500;

export interface RejectionReason {
  id: string;
  code: string;
  label: string;
  requiresNote: boolean;
}

export const RejectionReasons = {
  async list(): Promise<RejectionReason[]> {
    return sql`SELECT id, code, label, requires_note AS "requiresNote" FROM rejection_reasons ORDER BY sort_order`;
  },
  async find(id: string): Promise<RejectionReason | null> {
    const rows = await sql`SELECT id, code, label, requires_note AS "requiresNote" FROM rejection_reasons WHERE id = ${id}`;
    return rows[0] ?? null;
  },
};

export const RejectionService = {
  /** UC-08 langkah 3–5 dan alternate 3a, 3b, 4a. Hanya dari Laporan Diterima (BR-05; BPMN "Laporan valid?"). */
  async reject(admin: Viewer, reportId: string, body: Record<string, unknown>) {
    const errors: FieldErrors = {};
    const note = typeof body.note === "string" ? body.note.trim() : "";
    const reason = isUuid(body.reasonId) ? await RejectionReasons.find(body.reasonId) : null;
    if (!body.reasonId) errors.reasonId = "Pilih alasan penolakan";
    else if (!reason) errors.reasonId = "Alasan penolakan tidak dikenal";
    else if (reason.requiresNote && !note) errors.note = "Catatan wajib diisi untuk alasan Lainnya";
    if (note.length > NOTE_MAX) errors.note = `Catatan maksimal ${NOTE_MAX} karakter`;
    if (Object.keys(errors).length) throw validationError(errors);

    const result = await sql.begin(async (tx) => {
      const incident = await lockOrNotFound(tx, reportId);
      if (incident.status !== "RECEIVED") throw await alreadyProcessed(tx, incident);
      // Alasan disimpan lebih dulu: CHECK reports_rejection_check mensyaratkan alasan pada setiap Laporan Ditolak.
      await tx`UPDATE reports SET rejection_reason_id = ${reason!.id}, rejection_note = ${note || null} WHERE incident_id = ${incident.incidentId}`;
      const members = await IncidentCommands.applyStatus(tx, incident.incidentId, "REJECTED", admin.id, note || null);
      await IncidentCommands.close(tx, incident.incidentId);
      const reasonText = note ? `${reason!.label} (${note})` : reason!.label;
      for (const m of NotificationService.latestPerCitizen(members)) {
        await NotificationService.send(tx, [m.reporterId], `Laporan ${m.reportNumber} ditolak`, `Alasan: ${reasonText}.`, m.id);
      }
      // BPMN: bila personel Polsek sudah dikerahkan, Admin Polsek menarik personel (UC-09).
      const deployed = await NotificationService.assignedOfficers(tx, incident.incidentId, "SECTOR_PERSONNEL");
      await NotificationService.send(tx, await NotificationService.sectorAdmins(tx, incident.policeSectorId),
        `Laporan ${incident.primaryReportNumber} ditolak`,
        `Laporan ditolak Admin Polres (alasan: ${reasonText}).${deployed.length ? ` ${deployed.length} personel Polsek masih dikerahkan; tarik personel dari lokasi.` : ""}`,
        incident.primaryReportId);
      return incident;
    });
    DashboardStream.broadcast({ event: "incident-updated", incidentId: result.incidentId, reportId: result.primaryReportId, policeSectorId: result.policeSectorId, agencyIds: await agencyIdsOf(result.incidentId) });
    return {
      message: "Laporan ditolak",
      report: { id: result.primaryReportId, reportNumber: result.primaryReportNumber, status: "REJECTED", statusLabel: STATUS_LABELS.REJECTED, rejection: { reason: reason!.label, note: note || null } },
    };
  },
};

// Detail Laporan memuat alasan penolakan (UC-08 langkah 6, UC-05).
registerDetailExtender(async (_viewer, report) => {
  if (report.currentStatus !== "REJECTED") return { rejection: null };
  const [row] = await sql`SELECT rr.code, rr.label, r.rejection_note AS note
    FROM reports r JOIN rejection_reasons rr ON rr.id = r.rejection_reason_id WHERE r.id = ${report.id}`;
  return { rejection: row ? { code: row.code, reason: row.label, note: row.note } : null };
});
