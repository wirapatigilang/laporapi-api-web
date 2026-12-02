/**
 * Daftar tugas petugas (aplikasi Android, UC-08 mobile "Melihat kejadian yang ditugaskan"):
 * Petugas Polres melihat Kejadian yang ditugaskan kepadanya; Petugas Instansi melihat Kejadian yang
 * didisposisikan; personel Polsek juga melihat Kejadian tempat ia ditugaskan Admin Polsek.
 */
import { sql } from "../db/client";
import { PRIORITY_LABELS, type Priority } from "../lib/activity";
import { validationError } from "../lib/errors";
import { isReportStatus, STATUS_LABELS, type ReportStatus } from "../lib/status";
import { forbidden, type Viewer } from "./access";
import { runBeforeRead } from "./report-view";

export async function listAssignments(viewer: Viewer, query: Record<string, string | undefined>) {
  if (viewer.role !== "POLICE_OFFICER" && viewer.role !== "AGENCY_OFFICER") throw forbidden();
  const status = query.status && query.status !== "ALL" ? query.status : null;
  if (status && !isReportStatus(status)) throw validationError({ status: "Status tidak dikenal" });
  await runBeforeRead();
  const me = viewer.id;
  const agencyId = viewer.agencyId;
  const sectorId = viewer.role === "AGENCY_OFFICER" ? viewer.policeSectorId : null;
  const rows = await sql`SELECT i.id AS "incidentId", p.id AS "reportId", p.report_number AS "reportNumber",
      p.current_status AS status, i.priority, p.latitude, p.longitude, d.name AS "districtName", p.reported_at AS "reportedAt",
      a.kind AS "assignmentKind", a.assigned_at AS "assignedAt", a.withdrawn_at AS "withdrawnAt",
      dp.dispatched_at AS "dispatchedAt", LEAST(a.assigned_at, dp.dispatched_at) AS "firstAssignedAt"
    FROM incidents i
    JOIN reports p ON p.id = i.primary_report_id
    JOIN districts d ON d.id = p.district_id
    LEFT JOIN assignments a ON a.incident_id = i.id AND a.officer_id = ${me}
    LEFT JOIN LATERAL (SELECT min(x.dispatched_at) AS dispatched_at FROM dispatches x WHERE x.report_id = p.id
      AND (${agencyId}::uuid IS NULL OR x.agency_id = ${agencyId}::uuid)) dp ON true
    WHERE (${status}::report_status IS NULL OR p.current_status = ${status}::report_status)
      AND (
        a.id IS NOT NULL
        OR (${agencyId}::uuid IS NOT NULL AND EXISTS (SELECT 1 FROM dispatches x WHERE x.report_id = p.id AND x.agency_id = ${agencyId}::uuid))
        OR (${sectorId}::uuid IS NOT NULL AND p.police_sector_id = ${sectorId}::uuid AND EXISTS (SELECT 1 FROM dispatches x WHERE x.report_id = p.id))
      )
    ORDER BY p.received_at DESC
    LIMIT 200`;
  return {
    assignments: rows.map((r: any) => ({
      incidentId: r.incidentId,
      reportId: r.reportId,
      reportNumber: r.reportNumber,
      status: r.status as ReportStatus,
      statusLabel: STATUS_LABELS[r.status as ReportStatus],
      priority: r.priority,
      priorityLabel: r.priority ? PRIORITY_LABELS[r.priority as Priority] : null,
      latitude: r.latitude,
      longitude: r.longitude,
      district: { name: r.districtName },
      reportedAt: r.reportedAt,
      // POLICE_OFFICER: penugasan Admin Polres; SECTOR_PERSONNEL: penugasan Admin Polsek; DISPOSITION: disposisi.
      source: r.assignmentKind ?? "DISPOSITION",
      // Waktu paling awal dari penugasan dan disposisi untuk petugas ini (amandemen UC-10 2026-12-02).
      assignedAt: r.firstAssignedAt,
      withdrawn: !!r.withdrawnAt,
      withdrawnAt: r.withdrawnAt,
      // FR-22 mobile: tindakan status hanya untuk Petugas Polres yang ditugaskan.
      canUpdateStatus: r.assignmentKind === "POLICE_OFFICER" && (r.status === "ASSIGNED" || r.status === "IN_PROGRESS"),
    })),
  };
}
