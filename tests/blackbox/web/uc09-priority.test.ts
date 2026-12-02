// Uji Black Box UC-09 Menetapkan Prioritas dan Mengerahkan Personel Polsek (spec: specs/008-uc09-sector-priority/spec.md)
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { api, db, newCitizen, SEED, SEED_PASSWORD } from "../helpers";
import { freshPoint, NANGA_MAHAP } from "../fixtures";
import { closeOpenIncidents, historyOf, newSectorPersonnel, notificationsFor, statusOf, submitReport, tokens, userId, verifiedReport, type Citizen } from "../scenario";
import { startFirmsMock, stopFirmsMock } from "../firms-mock";
import { startFcmMock, stopFcmMock, waitForPush } from "../fcm-mock";
import { closeBrowser, openPage, signIn, WEB_URL } from "./browser";

let citizen: Citizen;
let adminToken: string;
let sectorToken: string;
let personnelToken: string;
let sectorAdminId: string;
let personnelId: string;
let reasonId: string;

beforeAll(async () => {
  startFirmsMock();
  startFcmMock();
  await closeOpenIncidents();
  citizen = await newCitizen();
  adminToken = await tokens.admin();
  sectorToken = await tokens.sectorAdmin();
  personnelToken = await tokens.sectorPersonnel();
  sectorAdminId = await userId(SEED.sectorAdmin);
  personnelId = await userId(SEED.sectorPersonnel);
  [{ id: reasonId }] = await db`SELECT id FROM rejection_reasons WHERE code = 'PRANK'`;
});
afterAll(async () => {
  stopFirmsMock();
  stopFcmMock();
  await closeBrowser();
});

async function sectorDetail(reportId: string) {
  const page = await openPage();
  await signIn(page, SEED.sectorAdmin, SEED_PASSWORD);
  await page.goto(`${WEB_URL}/reports/${reportId}`, { waitUntil: "networkidle" });
  await page.getByTestId("sector-actions").waitFor();
  return page;
}
async function choosePriority(page: any, testId: "priority-emergency" | "priority-non-emergency", note?: string) {
  await page.getByTestId(testId).click();
  await page.getByTestId("priority-dialog").waitFor();
  if (note) await page.fill("#priority-note", note);
  await page.getByTestId("priority-yes").click();
  await page.waitForSelector('[data-testid="priority-flag"]');
}
const priority = (reportId: string, body: unknown, token = sectorToken) => api("POST", `/api/reports/${reportId}/priority`, body, token);
const assign = (reportId: string, officerIds: string[], token = sectorToken) => api("POST", `/api/reports/${reportId}/sector-personnel`, { officerIds }, token);

describe("UC-09 prioritas dan personel Polsek", () => {
  test("UJ-09.01 Admin Polsek menetapkan Darurat (dibuka dari Notifikasi) → prioritas tercatat, status tetap, Admin Polres diberi tahu dan melihatnya saat verifikasi", async () => {
    const report = await submitReport(citizen);
    const page = await openPage();
    await signIn(page, SEED.sectorAdmin, SEED_PASSWORD);
    await page.getByTestId("nav-notifications").click();
    const item = page.getByTestId("notification-item").filter({ hasText: `Laporan baru ${report.reportNumber}` });
    await Promise.all([page.waitForURL(`**/reports/${report.id}`), item.getByRole("button").click()]);
    await page.waitForLoadState("networkidle"); // tunggu hidrasi setelah muat ulang penuh
    await choosePriority(page, "priority-emergency", "Api dekat permukiman");
    expect(await page.getByTestId("action-result").innerText()).toBe("Prioritas ditetapkan: Darurat");
    expect(await page.getByTestId("priority-flag").innerText()).toBe("Darurat");
    expect(await page.getByTestId("priority-emergency").isDisabled()).toBe(true);
    expect(await page.getByTestId("assign-personnel-button").isEnabled()).toBe(true);
    expect(await statusOf(report.id)).toBe("RECEIVED");
    expect((await historyOf(report.id)).at(-1)).toMatchObject({ type: "ACTIVITY", activity: "PRIORITY_SET", actor_id: sectorAdminId, note: "Darurat. Api dekat permukiman" });
    expect((await notificationsFor(adminToken, report.id)).some((n) => n.title === `Prioritas laporan ${report.reportNumber}: Darurat`)).toBe(true);
    const list = await api("GET", "/api/incidents", undefined, adminToken);
    expect(list.body.incidents.find((i: any) => i.reportId === report.id)).toMatchObject({ priority: "EMERGENCY", priorityLabel: "Darurat" });

    const admin = await openPage();
    await signIn(admin, SEED.admin, SEED_PASSWORD);
    expect(await admin.locator(`[data-testid="incident-row"][data-report-number="${report.reportNumber}"] [data-testid="flag-emergency"]`).count()).toBe(1);
    await admin.goto(`${WEB_URL}/reports/${report.id}`, { waitUntil: "networkidle" });
    await admin.getByTestId("verify-button").click();
    expect(await admin.getByTestId("verify-priority-note").innerText()).toBe("Prioritas dari Admin Polsek: Darurat.");
  });

  test("UJ-09.02 prioritas Tidak Darurat → tombol tugaskan personel nonaktif dan API menolak penugasan (409)", async () => {
    const report = await submitReport(citizen);
    const page = await sectorDetail(report.id);
    await choosePriority(page, "priority-non-emergency");
    expect(await page.getByTestId("priority-flag").innerText()).toBe("Tidak Darurat");
    expect(await page.getByTestId("assign-personnel-button").isDisabled()).toBe(true);
    const res = await assign(report.id, [personnelId]);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe("Personel Polsek hanya ditugaskan sebelum verifikasi pada kejadian berprioritas Darurat");
    // Prioritas boleh diganti selama Laporan Diterima.
    expect((await priority(report.id, { priority: "EMERGENCY" })).status).toBe(200);
    expect((await assign(report.id, [personnelId])).status).toBe(201);
  });

  test("UJ-09.03 Darurat → Admin Polsek menugaskan personel Polsek ke lokasi sebelum verifikasi → personel diberi tahu dan melihat kejadian di daftar tugasnya", async () => {
    const report = await submitReport(citizen);
    expect((await priority(report.id, { priority: "EMERGENCY" })).status).toBe(200);
    const page = await sectorDetail(report.id);
    await page.getByTestId("assign-personnel-button").click();
    await page.getByTestId("personnel-dialog").waitFor();
    await page.locator('[data-testid="personnel-option"][value="' + personnelId + '"]').check();
    expect(await page.getByTestId("personnel-selected-count").innerText()).toMatch(/^1 dari \d+ dipilih$/);
    await page.getByTestId("personnel-submit").click();
    await page.waitForSelector('[data-testid="personnel-item"]');
    expect(await page.getByTestId("action-result").innerText()).toBe("Personel Polsek ditugaskan: Personel Polsek Sekadau Hilir");
    expect(await page.getByTestId("personnel-flag").innerText()).toBe("Personel Polsek dikerahkan");
    expect(await statusOf(report.id)).toBe("RECEIVED");
    expect((await historyOf(report.id)).at(-1)).toMatchObject({ type: "ACTIVITY", activity: "SECTOR_PERSONNEL_ASSIGNED", actor_id: sectorAdminId });
    expect((await notificationsFor(personnelToken, report.id)).some((n) => n.title === `Penugasan darurat: laporan ${report.reportNumber}`)).toBe(true);
    const mine = await api("GET", "/api/assignments", undefined, personnelToken);
    expect(mine.body.assignments.find((a: any) => a.reportId === report.id)).toMatchObject({ source: "SECTOR_PERSONNEL", priority: "EMERGENCY", status: "RECEIVED", withdrawn: false, canUpdateStatus: false });
    expect((await api("GET", `/api/reports/${report.id}`, undefined, personnelToken)).status).toBe(200);
    // Personel yang sama tidak ditugaskan dua kali.
    expect((await assign(report.id, [personnelId])).status).toBe(409);
  });

  test("UJ-09.04 laporan ditolak setelah personel dikerahkan → Admin Polsek diminta menarik, menarik personel, personel diberi tahu", async () => {
    const report = await submitReport(citizen);
    expect((await priority(report.id, { priority: "EMERGENCY" })).status).toBe(200);
    expect((await assign(report.id, [personnelId])).status).toBe(201);
    expect((await api("POST", `/api/reports/${report.id}/reject`, { reasonId }, adminToken)).status).toBe(200);
    const notice = (await notificationsFor(sectorToken, report.id)).find((n) => n.title === `Laporan ${report.reportNumber} ditolak`);
    expect(notice.body).toContain("1 personel Polsek masih dikerahkan; tarik personel dari lokasi.");

    const page = await sectorDetail(report.id);
    await page.getByTestId("withdraw-personnel-button").click();
    await page.getByTestId("withdraw-dialog").waitFor();
    await page.getByTestId("withdraw-yes").click();
    await page.waitForSelector('[data-testid="personnel-item"][data-withdrawn="true"]');
    expect(await page.getByTestId("action-result").innerText()).toBe("1 personel Polsek ditarik");
    expect(await page.getByTestId("withdraw-personnel-button").isDisabled()).toBe(true);
    expect(await statusOf(report.id)).toBe("REJECTED");
    expect((await historyOf(report.id)).at(-1)).toMatchObject({ type: "ACTIVITY", activity: "SECTOR_PERSONNEL_WITHDRAWN", actor_id: sectorAdminId });
    expect((await notificationsFor(personnelToken, report.id)).some((n) => n.title === `Penarikan personel: laporan ${report.reportNumber}`)).toBe(true);
    const mine = await api("GET", "/api/assignments", undefined, personnelToken);
    expect(mine.body.assignments.find((a: any) => a.reportId === report.id)).toMatchObject({ withdrawn: true, status: "REJECTED" });
    const again = await api("POST", `/api/reports/${report.id}/sector-personnel/withdraw`, {}, sectorToken);
    expect(again.status).toBe(409);
    expect(again.body.error.message).toBe("Tidak ada personel Polsek yang sedang dikerahkan");
  });

  // Amandemen 2026-12-02 (permintaan tim mobile): penerima notifikasi penugasan dan penarikan hanya personel yang ditugaskan.
  test("UJ-09.07 dua personel Polsek, hanya satu ditugaskan → notifikasi penugasan dan penarikan hanya untuk personel itu", async () => {
    const other = await newSectorPersonnel("Polsek Sekadau Hilir", "Personel Polsek Lain");
    const report = await submitReport(citizen);
    expect((await priority(report.id, { priority: "EMERGENCY" })).status).toBe(200);
    expect((await assign(report.id, [personnelId])).status).toBe(201);
    expect((await api("POST", `/api/reports/${report.id}/reject`, { reasonId }, adminToken)).status).toBe(200);
    expect((await api("POST", `/api/reports/${report.id}/sector-personnel/withdraw`, {}, sectorToken)).status).toBe(200);
    const recipients = async (title: string) =>
      (await db`SELECT recipient_id FROM notifications WHERE report_id = ${report.id} AND title = ${title}`).map((r: any) => r.recipient_id);
    expect(await recipients(`Penugasan darurat: laporan ${report.reportNumber}`)).toEqual([personnelId]);
    expect(await recipients(`Penarikan personel: laporan ${report.reportNumber}`)).toEqual([personnelId]);
    // Sejak amandemen 2026-12-02 (b) personel lain hanya menerima Notifikasi siaga darurat (UJ-09.08).
    expect((await notificationsFor(other.token, report.id)).map((n) => n.title)).toEqual([`Siaga darurat: laporan ${report.reportNumber}`]);
    await db`UPDATE users SET is_active = false WHERE id = ${other.id}`;
  });

  // Amandemen 2026-12-02 (b): notifikasi siaga darurat ke personel Polsek wilayah.
  test("UJ-09.08 Admin Polsek menetapkan Darurat → seluruh personel Polsek wilayah menerima Notifikasi siaga dan push; personel Polsek lain tidak", async () => {
    const mate = await newSectorPersonnel("Polsek Sekadau Hilir", "Personel Polsek Siaga");
    const elsewhere = await newSectorPersonnel("Polsek Nanga Mahap", "Personel Polsek Nanga Mahap");
    const device = `fcm-siaga-${crypto.randomUUID()}`;
    expect((await api("POST", "/api/devices", { token: device, platform: "android" }, mate.token)).status).toBe(200);
    const report = await submitReport(citizen);
    expect((await priority(report.id, { priority: "EMERGENCY", note: "Api dekat permukiman" })).status).toBe(200);
    const title = `Siaga darurat: laporan ${report.reportNumber}`;
    for (const token of [personnelToken, mate.token]) {
      const n = (await notificationsFor(token, report.id)).find((x) => x.title === title);
      expect(n).toBeDefined();
      expect(n.body).toBe("Admin Polsek Sekadau Hilir menetapkan kejadian karhutla di wilayah Polsek Anda sebagai Darurat. Catatan: Api dekat permukiman. Bersiap bila ditugaskan ke lokasi.");
    }
    expect(await notificationsFor(elsewhere.token, report.id)).toEqual([]);
    const [push] = await waitForPush(device);
    expect(push.body.message.notification.title).toBe(title);
    expect(push.body.message.data).toMatchObject({ reportId: report.id, recipientId: mate.id });
    await db`UPDATE users SET is_active = false WHERE id IN (${mate.id}, ${elsewhere.id})`;
  });

  test("UJ-09.09 Darurat ditetapkan lagi → tanpa Notifikasi siaga baru; Tidak Darurat → personel tidak diberi tahu; Tidak Darurat lalu Darurat → diberi tahu", async () => {
    const title = (r: { reportNumber: string }) => `Siaga darurat: laporan ${r.reportNumber}`;
    const count = async (r: { id: string; reportNumber: string }) => (await notificationsFor(personnelToken, r.id)).filter((n) => n.title === title(r)).length;
    const a = await submitReport(citizen);
    expect((await priority(a.id, { priority: "EMERGENCY" })).status).toBe(200);
    expect((await priority(a.id, { priority: "EMERGENCY" })).status).toBe(200);
    expect(await count(a)).toBe(1);
    const b = await submitReport(citizen);
    expect((await priority(b.id, { priority: "NON_EMERGENCY" })).status).toBe(200);
    expect(await notificationsFor(personnelToken, b.id)).toEqual([]);
    expect((await priority(b.id, { priority: "EMERGENCY" })).status).toBe(200);
    expect(await count(b)).toBe(1);
  });

  test("UJ-09.10 personel Polsek wilayah yang belum ditugaskan membuka detail: Kejadian Darurat 200 (tanpa nomor HP pelapor); Tidak Darurat 403; Polsek lain 403", async () => {
    const emergency = await submitReport(citizen);
    expect((await priority(emergency.id, { priority: "EMERGENCY" })).status).toBe(200);
    const d = await api("GET", `/api/reports/${emergency.id}`, undefined, personnelToken);
    expect(d.status).toBe(200);
    expect(d.body.report.reporter.phoneNumber).toBeNull();
    expect((await api("GET", `/api/reports/${emergency.id}/photo`, undefined, personnelToken)).status).toBe(200);
    // Belum masuk daftar tugas sampai ditugaskan atau didisposisikan.
    expect((await api("GET", "/api/assignments", undefined, personnelToken)).body.assignments.some((x: any) => x.reportId === emergency.id)).toBe(false);
    const normal = await submitReport(citizen);
    expect((await priority(normal.id, { priority: "NON_EMERGENCY" })).status).toBe(200);
    expect((await api("GET", `/api/reports/${normal.id}`, undefined, personnelToken)).status).toBe(403);
    const elsewhere = await newSectorPersonnel("Polsek Nanga Mahap", "Personel Polsek Lain Wilayah");
    expect((await api("GET", `/api/reports/${emergency.id}`, undefined, elsewhere.token)).status).toBe(403);
    await db`UPDATE users SET is_active = false WHERE id = ${elsewhere.id}`;
  });

  test("UJ-09.05 tabel keputusan status: penarikan sebelum ditolak, prioritas atau penugasan setelah verifikasi → 409; tombol terkunci", async () => {
    const received = await submitReport(citizen);
    const early = await api("POST", `/api/reports/${received.id}/sector-personnel/withdraw`, {}, sectorToken);
    expect(early.status).toBe(409);
    expect(early.body.error.message).toBe("Personel Polsek hanya ditarik bila laporan ditolak");
    const verified = await verifiedReport(citizen, adminToken);
    const late = await priority(verified.id, { priority: "EMERGENCY" });
    expect(late.status).toBe(409);
    expect(late.body.error.message).toBe("Laporan berstatus Laporan Diverifikasi; prioritas dan personel Polsek hanya diatur saat Laporan Diterima");
    expect((await assign(verified.id, [personnelId])).status).toBe(409);
    const page = await sectorDetail(verified.id);
    expect(await page.getByTestId("priority-emergency").isDisabled()).toBe(true);
    expect(await page.getByTestId("sector-locked").isVisible()).toBe(true);
  });

  test("UJ-09.06 hak akses dan isian: Polsek lain, Admin Polres, petugas → 403; prioritas tidak dikenal, personel kosong atau Polsek lain → 422", async () => {
    const outside = await submitReport(citizen, { at: freshPoint(NANGA_MAHAP) });
    expect((await priority(outside.id, { priority: "EMERGENCY" })).status).toBe(403);
    const report = await submitReport(citizen);
    expect((await priority(report.id, { priority: "EMERGENCY" }, adminToken)).status).toBe(403);
    expect((await priority(report.id, { priority: "EMERGENCY" }, personnelToken)).status).toBe(403);
    const bad = await priority(report.id, { priority: "SEDANG" });
    expect(bad.status).toBe(422);
    expect(bad.body.error.fields.priority).toBe("Pilih prioritas Darurat atau Tidak Darurat");
    expect((await priority(report.id, { priority: "EMERGENCY" })).status).toBe(200);
    const empty = await assign(report.id, []);
    expect(empty.status).toBe(422);
    expect(empty.body.error.fields.officerIds).toBe("Pilih minimal satu personel Polsek");
    const otherSector = await newSectorPersonnel("Polsek Nanga Mahap", "Personel Nanga Mahap");
    const wrong = await assign(report.id, [otherSector.id]);
    expect(wrong.status).toBe(422);
    expect(wrong.body.error.fields.officerIds).toBe("Personel harus personel aktif Polsek Anda");
    expect((await api("GET", "/api/sector-personnel", undefined, sectorToken)).body.personnel.some((p: any) => p.id === personnelId)).toBe(true);
    expect((await api("GET", "/api/sector-personnel", undefined, adminToken)).status).toBe(403);
    expect(await statusOf(report.id)).toBe("RECEIVED");
  });
});
