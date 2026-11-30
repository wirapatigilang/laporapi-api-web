/** Jenis kegiatan pada Riwayat Status (StatusHistory.type = ACTIVITY). */
export type ActivityKind =
  | "FIELD_CHECK_REQUESTED"
  | "PRIORITY_SET"
  | "SECTOR_PERSONNEL_ASSIGNED"
  | "SECTOR_PERSONNEL_WITHDRAWN"
  | "DISPOSITION_SENT";

/**
 * Label kegiatan. Kode lama (SECTOR_STANDBY, AGENCY_ADDED, DISPATCH_CONFIRMED, TEAM_DEPARTED,
 * SECTOR_PERSONNEL_DEPARTED) tetap diberi label agar riwayat yang sudah tercatat tetap terbaca;
 * sejak 30 November 2026 kegiatan itu tidak dicatat lagi.
 */
export const ACTIVITY_LABELS: Record<string, string> = {
  FIELD_CHECK_REQUESTED: "Permintaan cek lapangan",
  PRIORITY_SET: "Prioritas ditetapkan",
  SECTOR_PERSONNEL_ASSIGNED: "Personel Polsek ditugaskan",
  SECTOR_PERSONNEL_WITHDRAWN: "Personel Polsek ditarik",
  DISPOSITION_SENT: "Disposisi ke seluruh instansi",
  SECTOR_STANDBY: "Personel Polsek disiagakan",
  AGENCY_ADDED: "Instansi ditambahkan",
  DISPATCH_CONFIRMED: "Instansi mengonfirmasi tugas",
  TEAM_DEPARTED: "Tim instansi berangkat",
  SECTOR_PERSONNEL_DEPARTED: "Personel Polsek berangkat",
};

export type Priority = "EMERGENCY" | "NON_EMERGENCY";
export const PRIORITY_LABELS: Record<Priority, string> = { EMERGENCY: "Darurat", NON_EMERGENCY: "Tidak Darurat" };
export const isPriority = (v: unknown): v is Priority => v === "EMERGENCY" || v === "NON_EMERGENCY";
