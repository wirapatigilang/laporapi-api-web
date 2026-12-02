// Uji Black Box UC-10 Mendisposisikan Laporan dan Menugaskan Petugas Polres (spec: specs/009-uc10-disposition/spec.md)
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { api, db, newCitizen, SEED, SEED_PASSWORD } from "../helpers";
import { closeOpenIncidents, dispose, historyOf, incidentWithDuplicates, newOfficer, newPoliceOfficer, notificationsFor, statusOf, submitReport, tokens, userId, verifiedReport, type Citizen } from "../scenario";
import { startFirmsMock, stopFirmsMock } from "../firms-mock";
import { closeBrowser, openPage, signIn, WEB_URL } from "./browser";

let citizen: Citizen;
let adminToken: string;
let sectorToken: string;
let bpbdToken: string;
let policeToken: string;
let personnelToken: string;
let adminId: string;
let policeId: string;

beforeAll(async () => {
  startFirmsMock();
  await closeOpenIncidents();
  citizen = await newCitizen();
  adminToken = await tokens.admin();
  sectorToken = await tokens.sectorAdmin();
  bpbdToken = await tokens.officer(); // Petugas BPBD dari data awal
  policeToken = await tokens.policeOfficer();
  personnelToken = await tokens.sectorPersonnel();
  adminId = await userId(SEED.admin);
  policeId = await userId(SEED.policeOfficer);
});
afterAll(async () => {
  stopFirmsMock();
  await closeBrowser();
});

async function openDisposeDialog(reportId: string) {
  const page = await openPage();
  await signIn(page, SEED.admin, SEED_PASSWORD);
  await page.goto(`${WEB_URL}/reports/${reportId}`);
  await page.waitForSelector('[data-testid="detail-map"][data-ready="true"]'); // halaman sudah aktif (hidrasi selesai)
  await page.getByTestId("dispose-button").click();
  await page.getByTestId("dispose-dialog").waitFor();
  return page;
}
const dispatchCount = async (reportId: string) => (await db`SELECT count(*)::int AS n FROM dispatches WHERE report_id = ${reportId}`)[0].n as number;
const agencyCount = async () => (await db`SELECT count(*)::int AS n FROM agencies`)[0].n as number;

describe("UC-10 disposisi dan penugasan Petugas Polres", () => {
  test("UJ-10.01 Admin mendisposisikan Laporan Diverifikasi dan menugaskan Petugas Polres → seluruh instansi, Petugas Ditugaskan, notifikasi Warga, Petugas Polres, Petugas Instansi, personel Polsek", async () => {
    const report = await verifiedReport(citizen, adminToken);
    const page = await openDisposeDialog(report.id);
    expect(await page.getByTestId("disposition-agency").count()).toBe(await agencyCount());
    expect(await page.getByTestId("status-transition").innerText()).toContain("Petugas Ditugaskan");
    await page.getByTestId("police-officer-select").selectOption(policeId);
    await page.fill("#dispose-note", "Akses lewat jalan desa");
    await page.getByTestId("dispose-submit").click();
    await page.waitForSelector('[data-testid="report-status"] [data-status="ASSIGNED"]');
    expect(await page.getByTestId("action-result").innerText()).toBe(`Laporan didisposisikan ke ${await agencyCount()} instansi dan ditugaskan kepada Petugas Polres Sekadau`);
    expect(await page.getByTestId("police-officer").innerText()).toContain("Petugas Polres Sekadau");
    expect(await page.getByTestId("disposition-item").count()).toBe(await agencyCount());
    expect(await page.getByTestId("dispose-button").isDisabled()).toBe(true);

    expect(await statusOf(report.id)).toBe("ASSIGNED");
    expect(await dispatchCount(report.id)).toBe(await agencyCount());
    const history = await historyOf(report.id);
    expect(history.at(-2)).toMatchObject({ type: "ACTIVITY", activity: "DISPOSITION_SENT", actor_id: adminId });
    expect(history.at(-1)).toMatchObject({ type: "STATUS", status: "ASSIGNED", actor_id: adminId, note: "Petugas Polres: Petugas Polres Sekadau" });
    expect((await notificationsFor(citizen.token, report.id)).some((n) => n.title.includes("petugas ditugaskan") && n.body.includes("Petugas Polres Sekadau"))).toBe(true);
    expect((await notificationsFor(policeToken, report.id)).some((n) => n.title === `Penugasan baru: laporan ${report.reportNumber}` && n.body.includes("Akses lewat jalan desa"))).toBe(true);
    expect((await notificationsFor(bpbdToken, report.id)).some((n) => n.title === `Disposisi laporan ${report.reportNumber}`)).toBe(true);
    expect((await notificationsFor(personnelToken, report.id)).some((n) => n.title === `Disposisi laporan ${report.reportNumber}`)).toBe(true);
    expect((await notificationsFor(sectorToken, report.id)).some((n) => n.title.includes("didisposisikan"))).toBe(true);
  });

  test("UJ-10.02 daftar tugas: Petugas Polres (penugasan, boleh ubah status), Petugas Instansi dan personel Polsek (disposisi, hanya melihat)", async () => {
    const report = await verifiedReport(citizen, adminToken);
    expect((await dispose(report.id, adminToken)).status).toBe(201);
    const police = (await api("GET", "/api/assignments", undefined, policeToken)).body.assignments.find((a: any) => a.reportId === report.id);
    expect(police).toMatchObject({ source: "POLICE_OFFICER", status: "ASSIGNED", canUpdateStatus: true });
    const bpbd = (await api("GET", "/api/assignments", undefined, bpbdToken)).body.assignments.find((a: any) => a.reportId === report.id);
    expect(bpbd).toMatchObject({ source: "DISPOSITION", canUpdateStatus: false });
    const personnel = (await api("GET", "/api/assignments", undefined, personnelToken)).body.assignments.find((a: any) => a.reportId === report.id);
    expect(personnel).toMatchObject({ source: "DISPOSITION", canUpdateStatus: false });
    const detail = await api("GET", `/api/reports/${report.id}`, undefined, bpbdToken);
    expect(detail.status).toBe(200);
    expect(detail.body.report.policeOfficer.name).toBe("Petugas Polres Sekadau");
    expect(detail.body.report.reporter.phoneNumber).toBeNull(); // NFR-09
    expect((await api("GET", `/api/reports/${report.id}`, undefined, policeToken)).body.report.reporter.phoneNumber).not.toBeNull();
    expect((await api("GET", "/api/assignments", undefined, adminToken)).status).toBe(403);
  });

  // Amandemen 2026-12-02 (permintaan tim mobile): assignedAt = waktu paling awal dari penugasan dan disposisi.
  test("UJ-10.08 daftar tugas: assignedAt = waktu paling awal dari penugasan dan disposisi untuk petugas itu", async () => {
    const report = await submitReport(citizen);
    expect((await api("POST", `/api/reports/${report.id}/priority`, { priority: "EMERGENCY" }, sectorToken)).status).toBe(200);
    const personnelId = await userId(SEED.sectorPersonnel);
    expect((await api("POST", `/api/reports/${report.id}/sector-personnel`, { officerIds: [personnelId] }, sectorToken)).status).toBe(201);
    expect((await api("POST", `/api/reports/${report.id}/verify`, {}, adminToken)).status).toBe(200);
    expect((await dispose(report.id, adminToken)).status).toBe(201);
    const [{ first_dispatch }] = await db`SELECT min(dispatched_at) AS first_dispatch FROM dispatches WHERE report_id = ${report.id}`;
    const [{ personnel_at }] = await db`SELECT a.assigned_at AS personnel_at FROM assignments a WHERE a.officer_id = ${personnelId}
      AND a.incident_id = (SELECT incident_id FROM reports WHERE id = ${report.id})`;
    const [{ police_at }] = await db`SELECT a.assigned_at AS police_at FROM assignments a WHERE a.kind = 'POLICE_OFFICER'
      AND a.incident_id = (SELECT incident_id FROM reports WHERE id = ${report.id})`;
    const at = async (token: string) =>
      new Date((await api("GET", "/api/assignments", undefined, token)).body.assignments.find((a: any) => a.reportId === report.id).assignedAt).getTime();
    // Personel Polsek: ditugaskan Admin Polsek sebelum disposisi → waktu penugasan.
    expect(personnel_at.getTime()).toBeLessThan(first_dispatch.getTime());
    expect(await at(personnelToken)).toBe(personnel_at.getTime());
    // Petugas Polres: disposisi tercatat sesaat sebelum penugasannya → waktu disposisi.
    expect(await at(policeToken)).toBe(Math.min(first_dispatch.getTime(), police_at.getTime()));
    // Petugas Instansi: hanya disposisi.
    expect(await at(bpbdToken)).toBeGreaterThanOrEqual(first_dispatch.getTime());
  });

  test("UJ-10.03 Petugas Polres tidak dipilih → pesan di dialog, status tetap", async () => {
    const report = await verifiedReport(citizen, adminToken);
    const page = await openDisposeDialog(report.id);
    await page.getByTestId("dispose-submit").click();
    await page.getByTestId("police-officer-error").waitFor();
    expect(await page.getByTestId("police-officer-error").innerText()).toBe("Pilih Petugas Polres yang ditugaskan");
    expect(await page.getByTestId("dispose-dialog").isVisible()).toBe(true);
    expect(await statusOf(report.id)).toBe("VERIFIED");
    expect(await dispatchCount(report.id)).toBe(0);
  });

  test("UJ-10.04 yang dipilih bukan Petugas Polres aktif (Petugas Instansi, akun nonaktif) → 422", async () => {
    const report = await verifiedReport(citizen, adminToken);
    const bpbd = await newOfficer("BPBD");
    const notPolice = await dispose(report.id, adminToken, bpbd.id);
    expect(notPolice.status).toBe(422);
    expect(notPolice.body.error.fields.policeOfficerId).toBe("Pilih Petugas Polres yang aktif");
    const retired = await newPoliceOfficer("Petugas Pensiun");
    await db`UPDATE users SET is_active = false WHERE id = ${retired.id}`;
    expect((await dispose(report.id, adminToken, retired.id)).status).toBe(422);
    expect(await statusOf(report.id)).toBe("VERIFIED");
  });

  test("UJ-10.05 tabel keputusan status: Laporan Diterima, Petugas Ditugaskan (disposisi kedua), Laporan Ditolak → 409", async () => {
    const received = await submitReport(citizen);
    const r1 = await dispose(received.id, adminToken);
    expect(r1.status).toBe(409);
    expect(r1.body.error.message).toBe("Laporan harus diverifikasi lebih dahulu");
    const report = await verifiedReport(citizen, adminToken);
    expect((await dispose(report.id, adminToken)).status).toBe(201);
    const again = await dispose(report.id, adminToken, (await newPoliceOfficer()).id);
    expect(again.status).toBe(409);
    expect(again.body.error.message).toBe("Laporan berstatus Petugas Ditugaskan; disposisi hanya untuk Laporan Diverifikasi");
    expect((await db`SELECT count(*)::int AS n FROM assignments a JOIN reports r ON r.incident_id = a.incident_id WHERE r.id = ${report.id}`)[0].n).toBe(1);
  });

  test("UJ-10.06 laporan ganda ikut berstatus Petugas Ditugaskan; disposisi disimpan pada laporan utama", async () => {
    const { primary, dups, dupOwners } = await incidentWithDuplicates(1);
    expect((await api("POST", `/api/reports/${primary.id}/verify`, {}, adminToken)).status).toBe(200);
    expect((await dispose(dups[0].id, adminToken)).status).toBe(201);
    expect(await statusOf(primary.id)).toBe("ASSIGNED");
    expect(await statusOf(dups[0].id)).toBe("ASSIGNED");
    expect(await dispatchCount(primary.id)).toBe(await agencyCount());
    expect(await dispatchCount(dups[0].id)).toBe(0);
    expect((await notificationsFor(dupOwners[0].token, dups[0].id)).some((n) => n.title.includes("petugas ditugaskan"))).toBe(true);
  });

  test("UJ-10.07 Admin Polsek, Petugas Instansi, atau Petugas Polres mendisposisikan → 403", async () => {
    const report = await verifiedReport(citizen, adminToken);
    for (const t of [sectorToken, bpbdToken, policeToken]) expect((await dispose(report.id, t)).status).toBe(403);
    expect((await api("GET", "/api/police-officers", undefined, sectorToken)).status).toBe(403);
    const list = await api("GET", "/api/police-officers", undefined, adminToken);
    expect(list.body.officers.some((o: any) => o.id === policeId)).toBe(true);
    expect(await statusOf(report.id)).toBe("VERIFIED");
  });
});
