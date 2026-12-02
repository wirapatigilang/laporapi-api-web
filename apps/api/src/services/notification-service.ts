import type { SQL } from "bun";
import { sql } from "../db/client";
import type { IncidentMember } from "../repositories/incident-repository";
import { DashboardStream } from "./dashboard-stream";
import { PushService } from "./push-service";

/**
 * NotificationService: menyimpan Notifikasi di basis data. Setiap Notifikasi yang tersimpan juga
 * dikirim lewat FCM ke perangkat Android penerima oleh PushService (UC-05 amandemen 2026-12-02).
 */
export const NotificationService = {
  /** Langkah 9: laporan baru dikirim bersamaan ke semua Admin Polres aktif dan Admin Polsek wilayah (BR-03; 6a: Admin Polres saja). */
  async notifyNewReport(tx: SQL, report: { id: string; reportNumber: string; districtName: string; policeSectorId: string | null }) {
    const recipients = await tx`SELECT id FROM users
      WHERE is_active AND (role = 'ADMIN'
        OR (role = 'SECTOR_ADMIN' AND ${report.policeSectorId}::uuid IS NOT NULL AND police_sector_id = ${report.policeSectorId}))`;
    const title = `Laporan baru ${report.reportNumber}`;
    const body = report.policeSectorId
      ? `Laporan karhutla baru di Kecamatan ${report.districtName}, menunggu verifikasi.`
      : `Laporan karhutla baru di Kecamatan ${report.districtName}, menunggu verifikasi. Polsek belum ditentukan.`;
    const saved: { id: string; recipientId: string }[] = [];
    for (const { id } of recipients) {
      saved.push(...(await tx`INSERT INTO notifications (recipient_id, report_id, title, body) VALUES (${id}, ${report.id}, ${title}, ${body})
        RETURNING id, recipient_id AS "recipientId"`));
    }
    PushService.schedule();
    DashboardStream.notifyAfterCommit(saved);
    return recipients.length;
  },

  /** NotificationService.send: satu Notifikasi per penerima (penerima ganda diabaikan). */
  async send(tx: SQL, recipientIds: string[], title: string, body: string, reportId: string | null = null) {
    const unique = [...new Set(recipientIds)];
    const saved: { id: string; recipientId: string }[] = [];
    for (const id of unique) {
      saved.push(...(await tx`INSERT INTO notifications (recipient_id, report_id, title, body) VALUES (${id}, ${reportId}, ${title}, ${body})
        RETURNING id, recipient_id AS "recipientId"`));
    }
    if (unique.length > 0) PushService.schedule();
    // Amandemen UC-06 2026-12-02: jumlah belum dibaca di aplikasi web diperbarui lewat SSE setelah transaksi selesai.
    DashboardStream.notifyAfterCommit(saved);
    return unique.length;
  },

  /**
   * Penerima Notifikasi perubahan status di pihak Warga: satu per Warga per perubahan. Bila seorang Warga
   * punya beberapa Laporan dalam satu Kejadian, yang dipakai Laporan terbarunya (UC-05 amandemen 2026-12-02).
   * `members` sudah urut menurut waktu diterima (lama ke baru).
   */
  latestPerCitizen(members: IncidentMember[]): IncidentMember[] {
    const byCitizen = new Map<string, IncidentMember>();
    for (const m of members) byCitizen.set(m.reporterId, m);
    return [...byCitizen.values()];
  },

  async admins(tx: SQL): Promise<string[]> {
    return (await tx`SELECT id FROM users WHERE is_active AND role = 'ADMIN'`).map((r: { id: string }) => r.id);
  },

  /** Admin Polsek wilayah Kejadian. */
  async sectorAdmins(tx: SQL, policeSectorId: string | null): Promise<string[]> {
    if (!policeSectorId) return [];
    return (await tx`SELECT id FROM users WHERE is_active AND role = 'SECTOR_ADMIN' AND police_sector_id = ${policeSectorId}`).map(
      (r: { id: string }) => r.id,
    );
  },

  /** Seluruh personel Polsek aktif (Petugas Instansi bersatuan Polsek) dari Polsek wilayah Kejadian. */
  async sectorPersonnel(tx: SQL, policeSectorId: string | null): Promise<string[]> {
    if (!policeSectorId) return [];
    return (await tx`SELECT id FROM users WHERE is_active AND role = 'AGENCY_OFFICER' AND police_sector_id = ${policeSectorId}`).map(
      (r: { id: string }) => r.id,
    );
  },

  /**
   * Penerima disposisi (BR-11): seluruh Petugas Instansi aktif dari instansi (Damkar, BPBD, Manggala Agni, DLH, TNI)
   * dan personel Polsek wilayah Kejadian (Petugas Instansi yang satuannya Polsek).
   */
  async dispositionRecipients(tx: SQL, policeSectorId: string | null): Promise<string[]> {
    return (await tx`SELECT id FROM users WHERE is_active AND role = 'AGENCY_OFFICER'
        AND (agency_id IS NOT NULL OR (${policeSectorId}::uuid IS NOT NULL AND police_sector_id = ${policeSectorId}::uuid))`).map(
      (r: { id: string }) => r.id,
    );
  },

  /** Petugas yang sedang ditugaskan pada Kejadian (Petugas Polres dan personel Polsek yang belum ditarik). */
  async assignedOfficers(tx: SQL, incidentId: string, kind: "POLICE_OFFICER" | "SECTOR_PERSONNEL" | null = null): Promise<string[]> {
    return (await tx`SELECT a.officer_id AS id FROM assignments a JOIN users u ON u.id = a.officer_id
        WHERE a.incident_id = ${incidentId} AND a.withdrawn_at IS NULL AND u.is_active
          AND (${kind}::assignment_kind IS NULL OR a.kind = ${kind}::assignment_kind)`).map((r: { id: string }) => r.id);
  },

  /** UC-05 langkah 4: Warga membuka Notifikasi (ditandai sudah dibaca) lalu menuju Detail Laporan. */
  async markRead(userId: string, id: string) {
    const rows = await sql`UPDATE notifications SET is_read = true WHERE id = ${id} AND recipient_id = ${userId}
      RETURNING id, report_id AS "reportId", title, body, is_read AS "isRead", created_at AS "createdAt"`;
    if (rows[0]) void DashboardStream.notifyUnread([userId]);
    return rows[0] ?? null;
  },

  async listFor(userId: string) {
    return sql`SELECT id, report_id AS "reportId", title, body, is_read AS "isRead", created_at AS "createdAt"
      FROM notifications WHERE recipient_id = ${userId} ORDER BY created_at DESC LIMIT 100`;
  },
};
