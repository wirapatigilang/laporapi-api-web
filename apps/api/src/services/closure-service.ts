/**
 * ClosureService: UC-13 Menyatakan Pemadaman Selesai (Warga) dan penutupan otomatis setelah 3 hari.
 * BPMN to-be: setelah [Resolved], gerbang berbasis peristiwa: "Konfirmasi warga diterima" → [Closed],
 * atau "3 hari tanpa konfirmasi" → [Closed] otomatis. Laporan tidak dibuka ulang (BR-17).
 */
import type { SQL } from "bun";
import { sql } from "../db/client";
import { ApiError } from "../lib/errors";
import { STATUS_LABELS } from "../lib/status";
import { agencyIdsOf, IncidentCommands, type LockedIncident } from "../repositories/incident-repository";
import type { ReportRow } from "../repositories/report-repository";
import type { Viewer } from "./access";
import { registerCitizenDetailExtender } from "./citizen-view";
import { DashboardStream } from "./dashboard-stream";
import { NotificationService } from "./notification-service";
import { findViewableReport, registerBeforeRead, registerDetailExtender } from "./report-view";

/** Batas konfirmasi Warga (BR-16). Dapat diubah lewat lingkungan hanya untuk keperluan pengujian. */
export const AUTO_CLOSE_HOURS = Number(process.env.AUTO_CLOSE_HOURS ?? 72);
export const AUTO_CLOSE_NOTE = "Ditutup otomatis setelah 3 hari tanpa konfirmasi Warga";

const autoCloseAt = (resolvedAt: Date | null) => (resolvedAt ? new Date(new Date(resolvedAt).getTime() + AUTO_CLOSE_HOURS * 3600_000) : null);

async function closeIncident(tx: SQL, incident: LockedIncident, actor: Viewer | null) {
  const note = actor ? null : AUTO_CLOSE_NOTE;
  const members = await IncidentCommands.applyStatus(tx, incident.incidentId, "CLOSED", actor?.id ?? null, note);
  await IncidentCommands.close(tx, incident.incidentId);
  for (const m of NotificationService.latestPerCitizen(members)) {
    if (actor && m.reporterId === actor.id) continue;
    await NotificationService.send(tx, [m.reporterId], `Laporan ${m.reportNumber} ditutup`,
      actor ? "Warga pelapor menyatakan pemadaman selesai. Laporan ditutup." : `${AUTO_CLOSE_NOTE}.`, m.id);
  }
  const staff = [
    ...(await NotificationService.admins(tx)),
    ...(await NotificationService.sectorAdmins(tx, incident.policeSectorId)),
    ...(await NotificationService.assignedOfficers(tx, incident.incidentId, "POLICE_OFFICER")),
  ];
  await NotificationService.send(tx, staff, `Laporan ${incident.primaryReportNumber} ditutup`,
    actor ? `${actor.name} (Warga) menyatakan pemadaman selesai.` : `${AUTO_CLOSE_NOTE}.`, incident.primaryReportId);
}

async function broadcast(incident: LockedIncident) {
  DashboardStream.broadcast({
    event: "incident-updated", incidentId: incident.incidentId, reportId: incident.primaryReportId,
    policeSectorId: incident.policeSectorId, agencyIds: await agencyIdsOf(incident.incidentId),
  });
}

export const ClosureService = {
  /** UC-13 langkah 3–5 dan alternate 3a–3d. P-14 dokumen mobile: pelapor mana pun dalam Kejadian; konfirmasi pertama menutup. */
  async close(citizen: Viewer, reportId: string) {
    await this.autoCloseExpired();
    const report = await findViewableReport(citizen, reportId); // 404 / 403 (bukan laporan miliknya)
    const result = await sql.begin(async (tx) => {
      const incident = (await IncidentCommands.lockByReport(tx, report.id))!;
      if (incident.status !== "RESOLVED") {
        const [code, message] =
          incident.status === "CLOSED" ? ["ALREADY_CLOSED", "Laporan sudah ditutup"]
          : incident.status === "REJECTED" ? ["ALREADY_PROCESSED", "Laporan sudah ditolak"]
          : ["NOT_RESOLVED", "Pemadaman belum dinyatakan selesai oleh Petugas Polres"];
        throw new ApiError(409, code, message, undefined, { currentStatus: incident.status, currentStatusLabel: STATUS_LABELS[incident.status] });
      }
      await closeIncident(tx, incident, citizen);
      return incident;
    });
    await broadcast(result);
    return { message: "Laporan ditutup. Terima kasih atas konfirmasi Anda", report: { id: report.id, status: "CLOSED", statusLabel: STATUS_LABELS.CLOSED } };
  },

  /** Alternate 2a: Kejadian Penanganan Selesai yang melewati batas 3 hari ditutup Sistem (tepat 72 jam = ditutup). */
  async autoCloseExpired(): Promise<number> {
    const due = await sql`SELECT i.id, i.primary_report_id AS "primaryReportId" FROM incidents i JOIN reports p ON p.id = i.primary_report_id
      WHERE i.is_open AND p.current_status = 'RESOLVED' AND i.resolved_at <= now() - make_interval(hours => ${AUTO_CLOSE_HOURS})`;
    let closed = 0;
    for (const row of due as { id: string; primaryReportId: string }[]) {
      const incident = await sql.begin(async (tx) => {
        const locked = await IncidentCommands.lockByReport(tx, row.primaryReportId);
        // Diperiksa ulang setelah dikunci: Warga mungkin baru saja menutupnya.
        if (!locked || locked.status !== "RESOLVED" || !locked.isOpen) return null;
        await closeIncident(tx, locked, null);
        return locked;
      });
      if (incident) {
        closed += 1;
        await broadcast(incident);
      }
    }
    return closed;
  },
};

/** AutoCloseJob: penjadwal di proses API, tiap 1 menit (selain dipanggil sebelum Laporan dibaca). */
export function startAutoCloseJob(intervalMs = 60_000) {
  const timer = setInterval(() => ClosureService.autoCloseExpired().catch((e) => console.error("AutoCloseJob", e)), intervalMs);
  timer.unref?.();
  return timer;
}

registerBeforeRead(() => ClosureService.autoCloseExpired());

async function resolvedAtOf(report: ReportRow): Promise<Date | null> {
  const [row] = await sql`SELECT resolved_at AS "resolvedAt" FROM incidents WHERE id = ${report.incidentId}`;
  return row?.resolvedAt ?? null;
}

// FR-23 mobile: Warga melihat batas waktu konfirmasi dan apakah tombol Nyatakan Selesai boleh ditampilkan.
registerCitizenDetailExtender(async (report) => {
  const resolvedAt = await resolvedAtOf(report);
  const waiting = report.currentStatus === "RESOLVED";
  return { resolvedAt, autoCloseAt: waiting ? autoCloseAt(resolvedAt) : null, canClose: waiting };
});
registerDetailExtender(async (_viewer, report) => {
  const resolvedAt = await resolvedAtOf(report);
  return { resolvedAt, autoCloseAt: report.currentStatus === "RESOLVED" ? autoCloseAt(resolvedAt) : null };
});
