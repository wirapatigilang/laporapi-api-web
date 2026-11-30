/**
 * ReportStatus: tujuh status dan aturan maju satu tahap (BR-05 requirement mobile v0.7, BPMN to-be).
 * Dipakai bersama oleh UC-07, UC-08, UC-10, UC-11, UC-12, dan UC-13.
 */
export type ReportStatus = "RECEIVED" | "VERIFIED" | "REJECTED" | "ASSIGNED" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

export const STATUS_LABELS: Record<ReportStatus, string> = {
  RECEIVED: "Laporan Diterima",
  VERIFIED: "Laporan Diverifikasi",
  REJECTED: "Laporan Ditolak",
  ASSIGNED: "Petugas Ditugaskan",
  IN_PROGRESS: "Penanganan Berlangsung",
  RESOLVED: "Penanganan Selesai",
  CLOSED: "Laporan Ditutup",
};

export const REPORT_STATUSES = Object.keys(STATUS_LABELS) as ReportStatus[];
export const isReportStatus = (v: unknown): v is ReportStatus => typeof v === "string" && v in STATUS_LABELS;

/** Urutan utama. REJECTED hanya cabang dari RECEIVED (BPMN: keputusan "Laporan valid?" saat verifikasi). */
const MAIN_LINE: ReportStatus[] = ["RECEIVED", "VERIFIED", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"];

export const ReportStatusRules = {
  /** Status berikutnya pada urutan utama, atau null untuk status akhir. */
  next(status: ReportStatus): ReportStatus | null {
    if (status === "REJECTED") return null;
    const i = MAIN_LINE.indexOf(status);
    return MAIN_LINE[i + 1] ?? null;
  },

  /** Hanya boleh maju satu tahap; Laporan Ditolak hanya dari Laporan Diterima. Laporan tidak dibuka ulang (BR-17). */
  canTransitionTo(from: ReportStatus, to: ReportStatus): boolean {
    if (to === "REJECTED") return from === "RECEIVED";
    return this.next(from) === to;
  },

  /** Laporan Ditolak dan Laporan Ditutup adalah status akhir dan menutup tiket Kejadian (BR-07). */
  isFinal(status: ReportStatus): boolean {
    return status === "REJECTED" || status === "CLOSED";
  },
};
