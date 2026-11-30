// Uji Black Box UC-11 Memulai Penanganan, lapis API untuk aplikasi Android Petugas Polres (spec: specs/010-uc11-handling-status/spec.md)
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { api, newCitizen, SEED } from "./helpers";
import { assignedReport, closeOpenIncidents, historyOf, incidentWithDuplicates, newPoliceOfficer, notificationsFor, statusOf, submitReport, tokens, userId, verifiedReport, type Citizen } from "./scenario";
import { startFirmsMock, stopFirmsMock } from "./firms-mock";

let citizen: Citizen;
let adminToken: string;
let sectorToken: string;
let bpbdToken: string;
let personnelToken: string;
let police: { id: string; token: string };

beforeAll(async () => {
  startFirmsMock();
  await closeOpenIncidents();
  citizen = await newCitizen();
  adminToken = await tokens.admin();
  sectorToken = await tokens.sectorAdmin();
  bpbdToken = await tokens.officer();
  personnelToken = await tokens.sectorPersonnel();
  police = { id: await userId(SEED.policeOfficer), token: await tokens.policeOfficer() };
});
afterAll(stopFirmsMock);

const status = (reportId: string, body: unknown, token = police.token) => api("POST", `/api/reports/${reportId}/status`, body, token);

describe("UC-11 memulai penanganan (Petugas Polres)", () => {
  test("UJ-11.01 Petugas Polres yang ditugaskan tiba di lokasi → Penanganan Berlangsung; Warga, Admin Polres, Admin Polsek diberi tahu", async () => {
    const report = await assignedReport(citizen, adminToken, police.id);
    const res = await status(report.id, { nextStatus: "IN_PROGRESS", note: "Tiba di lokasi, pemadaman dimulai" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ message: "Status menjadi Penanganan Berlangsung", report: { status: "IN_PROGRESS", statusLabel: "Penanganan Berlangsung" } });
    expect(await statusOf(report.id)).toBe("IN_PROGRESS");
    expect((await historyOf(report.id)).at(-1)).toMatchObject({ type: "STATUS", status: "IN_PROGRESS", actor_id: police.id, note: "Tiba di lokasi, pemadaman dimulai" });
    const n = (await notificationsFor(citizen.token, report.id)).find((x) => x.title.includes("penanganan berlangsung"));
    expect(n.body).toContain("Petugas Polres Sekadau");
    expect(n.body.toLowerCase()).not.toContain("posisi");
    expect((await notificationsFor(adminToken, report.id)).some((x) => x.title.includes("penanganan berlangsung"))).toBe(true);
    expect((await notificationsFor(sectorToken, report.id)).some((x) => x.title.includes("penanganan berlangsung"))).toBe(true);
    const mine = (await api("GET", "/api/assignments", undefined, police.token)).body.assignments.find((a: any) => a.reportId === report.id);
    expect(mine).toMatchObject({ status: "IN_PROGRESS", canUpdateStatus: true });
  });

  test("UJ-11.02 laporan ganda ikut Penanganan Berlangsung", async () => {
    const { primary, dups } = await incidentWithDuplicates(1);
    expect((await api("POST", `/api/reports/${primary.id}/verify`, {}, adminToken)).status).toBe(200);
    expect((await api("POST", `/api/reports/${primary.id}/disposition`, { policeOfficerId: police.id }, adminToken)).status).toBe(201);
    expect((await status(dups[0].id, { nextStatus: "IN_PROGRESS" })).status).toBe(200);
    expect(await statusOf(primary.id)).toBe("IN_PROGRESS");
    expect(await statusOf(dups[0].id)).toBe("IN_PROGRESS");
  });

  test("UJ-11.03 transisi status (state transition): Diverifikasi → Berlangsung, Berlangsung → Berlangsung, Berlangsung → Ditugaskan → 409 atau 422", async () => {
    const report = await assignedReport(citizen, adminToken, police.id);
    expect((await status(report.id, { nextStatus: "IN_PROGRESS" })).status).toBe(200);
    const twice = await status(report.id, { nextStatus: "IN_PROGRESS" });
    expect(twice.status).toBe(409);
    expect(twice.body.error.message).toBe("Status hanya boleh maju satu tahap: dari Penanganan Berlangsung ke Penanganan Selesai, bukan Penanganan Berlangsung");
    const back = await status(report.id, { nextStatus: "ASSIGNED" });
    expect(back.status).toBe(422);
    expect(back.body.error.fields.nextStatus).toBe("Petugas Polres hanya mengubah status menjadi Penanganan Berlangsung atau Penanganan Selesai");
    expect(await statusOf(report.id)).toBe("IN_PROGRESS");
    const unknown = await status(report.id, { nextStatus: "DONE" });
    expect(unknown.status).toBe(422);
  });

  test("UJ-11.04 Petugas Polres lain yang tidak ditugaskan → 403 'bukan Petugas Polres yang ditugaskan', status tetap", async () => {
    const report = await assignedReport(citizen, adminToken, police.id);
    const other = await newPoliceOfficer("Petugas Polres Lain");
    const res = await status(report.id, { nextStatus: "IN_PROGRESS" }, other.token);
    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe("Anda bukan Petugas Polres yang ditugaskan pada laporan ini");
    expect(await statusOf(report.id)).toBe("ASSIGNED");
    expect((await api("GET", `/api/reports/${report.id}`, undefined, other.token)).status).toBe(403);
  });

  test("UJ-11.05 Petugas Instansi, personel Polsek, Admin Polsek, Admin Polres tidak mengubah status (BR-06) → 403", async () => {
    const report = await assignedReport(citizen, adminToken, police.id);
    for (const t of [bpbdToken, personnelToken, sectorToken, adminToken]) {
      expect((await status(report.id, { nextStatus: "IN_PROGRESS" }, t)).status).toBe(403);
    }
    expect(await statusOf(report.id)).toBe("ASSIGNED");
  });

  test("UJ-11.06 Petugas Polres pada laporan yang belum ditugaskan kepadanya (Diterima, Diverifikasi) → 403", async () => {
    const received = await submitReport(citizen);
    expect((await status(received.id, { nextStatus: "IN_PROGRESS" })).status).toBe(403);
    const verified = await verifiedReport(citizen, adminToken);
    expect((await status(verified.id, { nextStatus: "IN_PROGRESS" })).status).toBe(403);
    expect(await statusOf(verified.id)).toBe("VERIFIED");
  });
});
