// Uji Black Box UC-12 Menyelesaikan Pemadaman, lapis API untuk aplikasi Android Petugas Polres (spec: specs/011-uc12-resolve/spec.md)
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { api, db, newCitizen, SEED, SEED_PASSWORD } from "./helpers";
import { north } from "./fixtures";
import { assignedReport, closeOpenIncidents, historyOf, incidentWithDuplicates, inProgressReport, newPoliceOfficer, notificationsFor, statusOf, submitReport, tokens, userId, type Citizen } from "./scenario";
import { startFirmsMock, stopFirmsMock } from "./firms-mock";
import { closeBrowser, openPage, signIn, WEB_URL } from "./web/browser";

let citizen: Citizen;
let adminToken: string;
let sectorToken: string;
let bpbdToken: string;
let police: { id: string; token: string };

beforeAll(async () => {
  startFirmsMock();
  await closeOpenIncidents();
  citizen = await newCitizen();
  adminToken = await tokens.admin();
  sectorToken = await tokens.sectorAdmin();
  bpbdToken = await tokens.officer();
  police = { id: await userId(SEED.policeOfficer), token: await tokens.policeOfficer() };
});
afterAll(async () => {
  stopFirmsMock();
  await closeBrowser();
});

const resolve = (reportId: string, token = police.token) => api("POST", `/api/reports/${reportId}/resolve`, {}, token);

describe("UC-12 menyelesaikan pemadaman (Petugas Polres)", () => {
  test("UJ-12.01 Petugas Polres menyelesaikan pemadaman → Penanganan Selesai (laporan ganda ikut), tiket tetap terbuka, Warga diminta konfirmasi, petugas lain diberi tahu", async () => {
    const { primary, dups, owner, dupOwners } = await incidentWithDuplicates(1);
    expect((await api("POST", `/api/reports/${primary.id}/verify`, {}, adminToken)).status).toBe(200);
    expect((await api("POST", `/api/reports/${primary.id}/disposition`, { policeOfficerId: police.id }, adminToken)).status).toBe(201);
    expect((await api("POST", `/api/reports/${primary.id}/status`, { nextStatus: "IN_PROGRESS" }, police.token)).status).toBe(200);
    const res = await resolve(primary.id);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ message: "Penanganan selesai, menunggu konfirmasi Warga", report: { status: "RESOLVED" } });
    expect(await statusOf(primary.id)).toBe("RESOLVED");
    expect(await statusOf(dups[0].id)).toBe("RESOLVED");
    const [inc] = await db`SELECT is_open, resolved_at FROM incidents WHERE id = ${primary.incidentId}`;
    expect(inc.is_open).toBe(true); // BR-07: Resolved belum menutup tiket
    expect(inc.resolved_at).not.toBeNull();
    expect((await historyOf(primary.id)).at(-1)).toMatchObject({ type: "STATUS", status: "RESOLVED", actor_id: police.id });
    for (const [c, r] of [[owner, primary], [dupOwners[0], dups[0]]] as const) {
      const n = (await notificationsFor(c.token, r.id)).find((x) => x.title.includes("mohon konfirmasi"));
      expect(n.body).toContain("Tanpa konfirmasi dalam 3 hari, laporan ditutup otomatis");
    }
    for (const t of [adminToken, sectorToken, bpbdToken]) {
      expect((await notificationsFor(t, primary.id)).some((x) => x.title === `Laporan ${primary.reportNumber}: pemadaman selesai`)).toBe(true);
    }
    const detail = (await api("GET", `/api/reports/${primary.id}`, undefined, owner.token)).body.report;
    expect(detail.canClose).toBe(true);
    expect(new Date(detail.autoCloseAt).getTime() - new Date(detail.resolvedAt).getTime()).toBe(72 * 3600 * 1000);

    // Web Admin Polres hanya menampilkan status dan batas konfirmasi (tanpa tombol Nyatakan Selesai).
    const page = await openPage();
    await signIn(page, SEED.admin, SEED_PASSWORD);
    await page.goto(`${WEB_URL}/reports/${primary.id}`);
    await page.getByTestId("close-deadline").waitFor();
    expect(await page.getByTestId("close-deadline").innerText()).toContain("ditutup otomatis");
    expect(await page.getByTestId("resolve-button").count()).toBe(0);
  });

  test("UJ-12.02 masih Petugas Ditugaskan → 409, status tetap", async () => {
    const report = await assignedReport(citizen, adminToken, police.id);
    const res = await resolve(report.id);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe("Status hanya boleh maju satu tahap: dari Petugas Ditugaskan ke Penanganan Berlangsung, bukan Penanganan Selesai");
    expect(await statusOf(report.id)).toBe("ASSIGNED");
  });

  test("UJ-12.03 Admin Polres, Admin Polsek, Petugas Instansi → 403 (BR-06: Resolved hanya oleh Petugas Polres)", async () => {
    const report = await inProgressReport(citizen, adminToken, police);
    for (const t of [adminToken, sectorToken, bpbdToken]) {
      expect((await resolve(report.id, t)).status).toBe(403);
      expect((await api("POST", `/api/reports/${report.id}/status`, { nextStatus: "RESOLVED" }, t)).status).toBe(403);
    }
    expect(await statusOf(report.id)).toBe("IN_PROGRESS");
  });

  test("UJ-12.04 Petugas Polres lain → 403; selesai lewat /status lalu /resolve lagi → 409", async () => {
    const report = await inProgressReport(citizen, adminToken, police);
    const other = await newPoliceOfficer("Petugas Polres Lain");
    expect((await resolve(report.id, other.token)).status).toBe(403);
    expect((await api("POST", `/api/reports/${report.id}/status`, { nextStatus: "RESOLVED", note: "Api padam" }, police.token)).status).toBe(200);
    const again = await resolve(report.id);
    expect(again.status).toBe(409);
    expect(await statusOf(report.id)).toBe("RESOLVED");
  });

  test("UJ-12.05 laporan baru 30 m dari Kejadian Penanganan Selesai → Kejadian baru (P-15, BR-17: tidak dibuka ulang)", async () => {
    const report = await inProgressReport(citizen, adminToken, police);
    expect((await resolve(report.id)).status).toBe(200);
    const again = await submitReport(await newCitizen(), { at: north({ latitude: report.latitude, longitude: report.longitude }, 30) });
    expect(again.isDuplicate).toBe(false);
    expect(again.incidentId).not.toBe(report.incidentId);
  });
});
