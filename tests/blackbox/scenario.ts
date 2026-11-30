/**
 * Penyiapan kondisi awal uji iterasi 4–12 lewat API (dan basis data uji bila kondisi
 * tidak dapat dibuat lewat API pada iterasi tersebut). Tidak mengimpor kode aplikasi.
 */
import { api, db, loginAs, newCitizen, SEED, SEED_PASSWORD, uniquePhone } from "./helpers";
import { freshPoint, jpegWithGps, jpegWithoutGps, north, reportForm } from "./fixtures";

export type Citizen = Awaited<ReturnType<typeof newCitizen>>;
type Point = { latitude: number; longitude: number };

/** Kondisi awal tiap berkas uji: tidak ada Kejadian terbuka dari uji sebelumnya. */
export async function closeOpenIncidents() {
  await db`UPDATE incidents SET is_open = false, closed_at = now() WHERE is_open`;
}

/** Warga mengirim Laporan (UC-04) dan mengembalikan isi `report` dari tanggapan. */
export async function submitReport(citizen: Citizen, opts: { at?: Point; exifAt?: Point | null; reportedAt?: string; description?: string } = {}) {
  const at = opts.at ?? freshPoint();
  const photo = opts.exifAt ? jpegWithGps(opts.exifAt.latitude, opts.exifAt.longitude) : jpegWithoutGps();
  const res = await api("POST", "/api/reports", reportForm({ photo, device: at, reportedAt: opts.reportedAt, description: opts.description }), citizen.token);
  if (res.status !== 201) throw new Error(`Gagal mengirim laporan uji: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.report as { id: string; reportNumber: string; incidentId: string; isDuplicate: boolean; latitude: number; longitude: number; status: string };
}

/** Kejadian dengan laporan utama dan `duplicates` laporan ganda (20 m ke utara, Warga berbeda). */
export async function incidentWithDuplicates(duplicates: number, at: Point = freshPoint()) {
  const owner = await newCitizen();
  const primary = await submitReport(owner, { at });
  const dups = [];
  const dupOwners = [];
  for (let i = 0; i < duplicates; i++) {
    const c = await newCitizen();
    dupOwners.push(c);
    dups.push(await submitReport(c, { at: north(at, 10 + i * 5) }));
  }
  return { owner, primary, dups, dupOwners, at };
}

export const tokens = {
  admin: () => loginAs(SEED.admin),
  sectorAdmin: () => loginAs(SEED.sectorAdmin),
  officer: () => loginAs(SEED.officer, "android"),
  policeOfficer: () => loginAs(SEED.policeOfficer, "android"),
  sectorPersonnel: () => loginAs(SEED.sectorPersonnel, "android"),
};

/** Notifikasi milik pemegang token untuk Laporan tertentu. */
export async function notificationsFor(token: string, reportId: string) {
  const res = await api("GET", "/api/notifications", undefined, token);
  return (res.body.notifications as any[]).filter((n) => n.reportId === reportId);
}

export const statusOf = async (reportId: string) => (await db`SELECT current_status FROM reports WHERE id = ${reportId}`)[0].current_status as string;
export const historyOf = (reportId: string) =>
  db`SELECT type, status, activity, note, actor_id FROM status_histories WHERE report_id = ${reportId} ORDER BY created_at, id`;

/** ID Instansi menurut sebagian namanya (mis. "BPBD", "TNI"). */
export async function agencyId(namePart: string): Promise<string> {
  const [row] = await db`SELECT id FROM agencies WHERE name ILIKE ${"%" + namePart + "%"}`;
  if (!row) throw new Error(`Instansi ${namePart} tidak ada`);
  return row.id;
}

/** Akun Petugas Instansi uji (dibuat langsung di basis data uji sebagai kondisi awal). */
export async function newOfficer(agencyNamePart: string, name = `Petugas ${agencyNamePart}`) {
  const phone = uniquePhone();
  const hash = await Bun.password.hash(SEED_PASSWORD);
  const [user] = await db`INSERT INTO users (name, phone_number, password_hash, role, agency_id)
    VALUES (${name}, ${phone}, ${hash}, 'AGENCY_OFFICER', ${await agencyId(agencyNamePart)}) RETURNING id`;
  return { id: user.id as string, name, phoneNumber: phone, token: await loginAs(phone, "android") };
}

/** Akun Petugas Polres uji. */
export async function newPoliceOfficer(name = "Petugas Polres Uji") {
  const phone = uniquePhone();
  const hash = await Bun.password.hash(SEED_PASSWORD);
  const [user] = await db`INSERT INTO users (name, phone_number, password_hash, role) VALUES (${name}, ${phone}, ${hash}, 'POLICE_OFFICER') RETURNING id`;
  return { id: user.id as string, name, phoneNumber: phone, token: await loginAs(phone, "android") };
}

/** Akun personel Polsek uji (Petugas Instansi bersatuan Polsek). */
export async function newSectorPersonnel(sectorName = "Polsek Sekadau Hilir", name = "Personel Polsek Uji") {
  const phone = uniquePhone();
  const hash = await Bun.password.hash(SEED_PASSWORD);
  const [user] = await db`INSERT INTO users (name, phone_number, password_hash, role, police_sector_id)
    VALUES (${name}, ${phone}, ${hash}, 'AGENCY_OFFICER', (SELECT id FROM police_sectors WHERE name = ${sectorName})) RETURNING id`;
  return { id: user.id as string, name, phoneNumber: phone, token: await loginAs(phone, "android") };
}

export const userId = async (phone: string) => (await db`SELECT id FROM users WHERE phone_number = ${phone}`)[0].id as string;

/** Laporan sampai berstatus Laporan Diverifikasi (UC-04 → UC-07). */
export async function verifiedReport(citizen: Citizen, adminToken: string, opts: Parameters<typeof submitReport>[1] = {}) {
  const report = await submitReport(citizen, opts);
  const res = await api("POST", `/api/reports/${report.id}/verify`, {}, adminToken);
  if (res.status !== 200) throw new Error(`Gagal memverifikasi laporan uji: ${res.status}`);
  return report;
}

/** Laporan didisposisikan ke seluruh instansi dan ditugaskan ke Petugas Polres (UC-10); bawaan: Petugas Polres seed. */
export async function dispose(reportId: string, adminToken: string, policeOfficerId?: string, note?: string) {
  return api("POST", `/api/reports/${reportId}/disposition`, { policeOfficerId: policeOfficerId ?? (await userId(SEED.policeOfficer)), note }, adminToken);
}

/** Laporan sampai Petugas Ditugaskan (UC-04 → UC-07 → UC-10). */
export async function assignedReport(citizen: Citizen, adminToken: string, policeOfficerId?: string, opts: Parameters<typeof submitReport>[1] = {}) {
  const report = await verifiedReport(citizen, adminToken, opts);
  const res = await dispose(report.id, adminToken, policeOfficerId);
  if (res.status !== 201) throw new Error(`Gagal mendisposisikan laporan uji: ${res.status} ${JSON.stringify(res.body)}`);
  return report;
}

/** Laporan sampai Penanganan Berlangsung (UC-11) lalu Penanganan Selesai (UC-12) oleh Petugas Polres pemegang token. */
export async function inProgressReport(citizen: Citizen, adminToken: string, police: { id: string; token: string }, opts: Parameters<typeof submitReport>[1] = {}) {
  const report = await assignedReport(citizen, adminToken, police.id, opts);
  const res = await api("POST", `/api/reports/${report.id}/status`, { nextStatus: "IN_PROGRESS" }, police.token);
  if (res.status !== 200) throw new Error(`Gagal memulai penanganan uji: ${res.status} ${JSON.stringify(res.body)}`);
  return report;
}
export async function resolvedReport(citizen: Citizen, adminToken: string, police: { id: string; token: string }, opts: Parameters<typeof submitReport>[1] = {}) {
  const report = await inProgressReport(citizen, adminToken, police, opts);
  const res = await api("POST", `/api/reports/${report.id}/resolve`, {}, police.token);
  if (res.status !== 200) throw new Error(`Gagal menyelesaikan penanganan uji: ${res.status} ${JSON.stringify(res.body)}`);
  return report;
}
