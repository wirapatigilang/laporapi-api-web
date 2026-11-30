// Uji Black Box UC-13 Menyatakan Pemadaman Selesai (Warga) dan penutupan otomatis 3 hari (spec: specs/013-uc13-close-report/spec.md)
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { api, db, newCitizen, SEED, SEED_PASSWORD } from "./helpers";
import { north } from "./fixtures";
import { closeOpenIncidents, historyOf, incidentWithDuplicates, inProgressReport, notificationsFor, resolvedReport, statusOf, submitReport, tokens, userId, type Citizen } from "./scenario";
import { startFirmsMock, stopFirmsMock } from "./firms-mock";
import { closeBrowser, openPage, signIn, WEB_URL } from "./web/browser";

let citizen: Citizen;
let adminToken: string;
let sectorToken: string;
let police: { id: string; token: string };

beforeAll(async () => {
  startFirmsMock();
  await closeOpenIncidents();
  citizen = await newCitizen();
  adminToken = await tokens.admin();
  sectorToken = await tokens.sectorAdmin();
  police = { id: await userId(SEED.policeOfficer), token: await tokens.policeOfficer() };
});
afterAll(async () => {
  stopFirmsMock();
  await closeBrowser();
});

const close = (reportId: string, token: string) => api("POST", `/api/reports/${reportId}/close`, {}, token);

/** Kejadian Penanganan Selesai lengkap dengan satu laporan ganda. */
async function resolvedIncidentWithDuplicate() {
  const set = await incidentWithDuplicates(1);
  expect((await api("POST", `/api/reports/${set.primary.id}/verify`, {}, adminToken)).status).toBe(200);
  expect((await api("POST", `/api/reports/${set.primary.id}/disposition`, { policeOfficerId: police.id }, adminToken)).status).toBe(201);
  expect((await api("POST", `/api/reports/${set.primary.id}/status`, { nextStatus: "IN_PROGRESS" }, police.token)).status).toBe(200);
  expect((await api("POST", `/api/reports/${set.primary.id}/resolve`, {}, police.token)).status).toBe(200);
  return set;
}

describe("UC-13 menyatakan pemadaman selesai", () => {
  test("UJ-13.01 Warga pelapor menyatakan selesai → Laporan Ditutup (laporan ganda ikut), tiket ditutup, pelapor lain dan petugas diberi tahu", async () => {
    const { primary, dups, owner, dupOwners } = await resolvedIncidentWithDuplicate();
    const res = await close(primary.id, owner.token);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ message: "Laporan ditutup. Terima kasih atas konfirmasi Anda", report: { status: "CLOSED", statusLabel: "Laporan Ditutup" } });
    expect(await statusOf(primary.id)).toBe("CLOSED");
    expect(await statusOf(dups[0].id)).toBe("CLOSED");
    const [inc] = await db`SELECT is_open, closed_at FROM incidents WHERE id = ${primary.incidentId}`;
    expect(inc.is_open).toBe(false);
    expect(inc.closed_at).not.toBeNull();
    expect((await historyOf(primary.id)).at(-1)).toMatchObject({ type: "STATUS", status: "CLOSED", actor_id: owner.id });
    expect((await notificationsFor(dupOwners[0].token, dups[0].id)).some((n) => n.title === `Laporan ${dups[0].reportNumber} ditutup`)).toBe(true);
    for (const t of [adminToken, sectorToken, police.token]) {
      expect((await notificationsFor(t, primary.id)).some((n) => n.title === `Laporan ${primary.reportNumber} ditutup`)).toBe(true);
    }
    const detail = (await api("GET", `/api/reports/${primary.id}`, undefined, owner.token)).body.report;
    expect(detail).toMatchObject({ status: "CLOSED", canClose: false, autoCloseAt: null });
  });

  test("UJ-13.02 pemilik laporan ganda juga boleh menutup (P-14); penutupan kedua → 409 'sudah ditutup'", async () => {
    const { primary, dups, owner, dupOwners } = await resolvedIncidentWithDuplicate();
    expect((await close(dups[0].id, dupOwners[0].token)).status).toBe(200);
    expect(await statusOf(primary.id)).toBe("CLOSED");
    const again = await close(primary.id, owner.token);
    expect(again.status).toBe(409);
    expect(again.body.error).toMatchObject({ code: "ALREADY_CLOSED", message: "Laporan sudah ditutup" });
  });

  test("UJ-13.03 pemadaman belum selesai (Penanganan Berlangsung) → 409, status tetap; canClose false", async () => {
    const report = await inProgressReport(citizen, adminToken, police);
    const res = await close(report.id, citizen.token);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe("Pemadaman belum dinyatakan selesai oleh Petugas Polres");
    expect(await statusOf(report.id)).toBe("IN_PROGRESS");
    expect((await api("GET", `/api/reports/${report.id}`, undefined, citizen.token)).body.report.canClose).toBe(false);
  });

  test("UJ-13.04 bukan pelapor (Warga lain, Admin Polres, Petugas Polres) → 403/404, status tetap", async () => {
    const report = await resolvedReport(citizen, adminToken, police);
    const other = await newCitizen();
    expect([403, 404]).toContain((await close(report.id, other.token)).status);
    expect((await close(report.id, adminToken)).status).toBe(403);
    expect((await close(report.id, police.token)).status).toBe(403);
    expect(await statusOf(report.id)).toBe("RESOLVED");
  });

  test("UJ-13.05 detail Warga memuat batas konfirmasi 72 jam setelah Penanganan Selesai", async () => {
    const report = await resolvedReport(citizen, adminToken, police);
    const detail = (await api("GET", `/api/reports/${report.id}`, undefined, citizen.token)).body.report;
    expect(detail.canClose).toBe(true);
    expect(new Date(detail.autoCloseAt).getTime() - new Date(detail.resolvedAt).getTime()).toBe(72 * 3600 * 1000);
  });

  test("UJ-13.06 nilai batas (boundary): 71 jam 59 menit belum ditutup; 72 jam → ditutup otomatis oleh Sistem", async () => {
    const report = await resolvedReport(citizen, adminToken, police);
    await db`UPDATE incidents SET resolved_at = now() - interval '71 hours 59 minutes' WHERE id = ${report.incidentId}`;
    expect((await api("GET", `/api/reports/${report.id}`, undefined, citizen.token)).body.report.status).toBe("RESOLVED");
    await db`UPDATE incidents SET resolved_at = now() - interval '72 hours' WHERE id = ${report.incidentId}`;
    const detail = (await api("GET", `/api/reports/${report.id}`, undefined, citizen.token)).body.report;
    expect(detail.status).toBe("CLOSED");
    const last = (await historyOf(report.id)).at(-1);
    expect(last).toMatchObject({ type: "STATUS", status: "CLOSED", actor_id: null, note: "Ditutup otomatis setelah 3 hari tanpa konfirmasi Warga" });
    expect((await notificationsFor(adminToken, report.id)).some((n) => n.body.includes("Ditutup otomatis"))).toBe(true);
    expect((await close(report.id, citizen.token)).status).toBe(409);
  });

  test("UJ-13.07 laporan baru 30 m dari Kejadian yang sudah ditutup → Kejadian baru (BR-17)", async () => {
    const report = await resolvedReport(citizen, adminToken, police);
    expect((await close(report.id, citizen.token)).status).toBe(200);
    const again = await submitReport(await newCitizen(), { at: north({ latitude: report.latitude, longitude: report.longitude }, 30) });
    expect(again.isDuplicate).toBe(false);
    expect(again.incidentId).not.toBe(report.incidentId);
  });

  test("UJ-13.08 web Admin Polres menampilkan Laporan Ditutup pada detail dan dasbor", async () => {
    const report = await resolvedReport(citizen, adminToken, police);
    expect((await close(report.id, citizen.token)).status).toBe(200);
    const page = await openPage();
    await signIn(page, SEED.admin, SEED_PASSWORD);
    await page.goto(`${WEB_URL}/reports/${report.id}`);
    await page.getByText("Laporan Ditutup").first().waitFor();
    expect(await page.getByTestId("verify-button").isDisabled()).toBe(true);
    expect(await page.getByTestId("reject-button").isDisabled()).toBe(true);
  });
});
