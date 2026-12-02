// Uji Black Box UC-05 Memantau Status Laporan (spec: specs/007-uc05-track-status/spec.md)
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { api, db, newCitizen, SEED } from "./helpers";
import { freshPoint, north, reportForm } from "./fixtures";
import { fcmMessages, startFcmMock, stopFcmMock, waitForPush } from "./fcm-mock";
import { closeOpenIncidents, dispose, incidentWithDuplicates, notificationsFor, submitReport, tokens, type Citizen } from "./scenario";

let adminToken: string;
let adminId: string;
let reasons: Record<string, string>;

beforeAll(async () => {
  startFcmMock();
  await closeOpenIncidents();
  adminToken = await tokens.admin();
  [{ id: adminId }] = await db`SELECT id FROM users WHERE phone_number = ${SEED.admin}`;
  reasons = Object.fromEntries((await db`SELECT code, id FROM rejection_reasons`).map((r: any) => [r.code, r.id]));
});

afterAll(() => stopFcmMock());

const mine = (c: Citizen, q = "") => api("GET", `/api/reports/mine${q}`, undefined, c.token);
const detail = (c: Citizen, id: string) => api("GET", `/api/reports/${id}`, undefined, c.token);

describe("UC-05 memantau status laporan", () => {
  let citizen: Citizen;
  let sent: Awaited<ReturnType<typeof submitReport>>[];

  test("UJ-05.01 Warga dengan tiga laporan meminta daftar → tiga laporan miliknya, terbaru lebih dulu, berisi nomor, waktu, kecamatan, foto, status", async () => {
    citizen = await newCitizen();
    sent = [];
    for (let i = 0; i < 3; i++) sent.push(await submitReport(citizen));
    await submitReport(await newCitizen()); // laporan Warga lain tidak ikut
    const res = await mine(citizen);
    expect(res.status).toBe(200);
    expect(res.body.reports.map((r: any) => r.reportNumber)).toEqual(sent.map((r) => r.reportNumber).reverse());
    const first = res.body.reports[0];
    expect(first).toMatchObject({ id: sent[2].id, status: "RECEIVED", statusLabel: "Laporan Diterima", district: { name: "Sekadau Hilir" }, photoUrl: `/api/reports/${sent[2].id}/photo` });
    expect(typeof first.reportedAt).toBe("string");
    expect((await api("GET", first.photoUrl, undefined, citizen.token)).status).toBe(200);
  });

  test("UJ-05.02 daftar disaring Laporan Diverifikasi → hanya laporan berstatus tersebut", async () => {
    expect((await api("POST", `/api/reports/${sent[1].id}/verify`, {}, adminToken)).status).toBe(200);
    const res = await mine(citizen, "?status=VERIFIED");
    expect(res.body.reports.map((r: any) => r.id)).toEqual([sent[1].id]);
    expect((await mine(citizen, "?status=ALL")).body.reports.length).toBe(3);
    const bad = await mine(citizen, "?status=DONE");
    expect(bad.status).toBe(422);
    expect(bad.body.error.fields.status).toBe("Status tidak dikenal");
  });

  test("UJ-05.03 Warga yang belum pernah melapor → daftar kosong", async () => {
    const res = await mine(await newCitizen());
    expect(res.status).toBe(200);
    expect(res.body.reports).toEqual([]);
  });

  test("UJ-05.04 detail laporan berstatus Petugas Ditugaskan → status, riwayat bertanggal, nama petugas; tanpa posisi tim", async () => {
    // Kondisi awal: Laporan didisposisikan dan ditugaskan ke Petugas Polres lewat UC-10.
    const r = sent[1];
    expect((await dispose(r.id, adminToken)).status).toBe(201);
    const res = await detail(citizen, r.id);
    expect(res.status).toBe(200);
    const d = res.body.report;
    expect(d).toMatchObject({ status: "ASSIGNED", statusLabel: "Petugas Ditugaskan", photoUrl: `/api/reports/${r.id}/photo`, district: { name: "Sekadau Hilir" } });
    expect(d.latitude).toBeCloseTo(r.latitude, 5);
    expect(d.history.map((h: any) => h.statusLabel)).toEqual(["Laporan Diterima", "Laporan Diverifikasi", "Petugas Ditugaskan"]);
    expect(d.history.every((h: any) => typeof h.createdAt === "string")).toBe(true);
    expect(d.history[2].actorName).toBe("Admin Polres Sekadau");
    expect(d.history[2].note).toBe("Petugas Polres: Petugas Polres Sekadau");
    expect(d.handlingOfficer).toEqual({ name: "Petugas Polres Sekadau" });
    expect(d.handlingAgencies.map((a: any) => a.name)).toContain("BPBD Kabupaten Sekadau");
    expect(d.canClose).toBe(false);
    // Tidak ada data posisi tim, data pelapor lain, atau petunjuk titik panas.
    const text = JSON.stringify(res.body);
    for (const key of ["teamPosition", "duplicates", "reporter", "hasLocationMismatch", "photoCoordinate"]) expect(text).not.toContain(`"${key}"`);
    expect(res.body.hotspots).toBeNull();
  });

  test("UJ-05.05 detail laporan yang ditolak → alasan penolakan tampil", async () => {
    const r = sent[0];
    expect((await api("POST", `/api/reports/${r.id}/reject`, { reasonId: reasons.OTHER, note: "Asap dari dapur warga" }, adminToken)).status).toBe(200);
    const d = (await detail(citizen, r.id)).body.report;
    expect(d.status).toBe("REJECTED");
    expect(d.rejection).toEqual({ code: "OTHER", reason: "Lainnya", note: "Asap dari dapur warga" });
  });

  test("UJ-05.06 detail laporan ganda → keterangan tergabung dengan nomor laporan utama, status mengikuti laporan utama", async () => {
    const { primary, dups, dupOwners } = await incidentWithDuplicates(1);
    expect((await api("POST", `/api/reports/${primary.id}/verify`, {}, adminToken)).status).toBe(200);
    const d = (await detail(dupOwners[0], dups[0].id)).body.report;
    expect(d.isDuplicate).toBe(true);
    expect(d.primaryReportNumber).toBe(primary.reportNumber);
    expect(d.duplicateNote).toBe(`Tergabung dengan laporan #${primary.reportNumber}`);
    expect(d.status).toBe("VERIFIED");
    const list = (await mine(dupOwners[0])).body.reports;
    expect(list[0]).toMatchObject({ isDuplicate: true, primaryReportNumber: primary.reportNumber, status: "VERIFIED" });
  });

  test("UJ-05.07 Warga meminta detail laporan milik warga lain → 403", async () => {
    const other = await newCitizen();
    const res = await detail(other, sent[2].id);
    expect(res.status).toBe(403);
    expect((await api("GET", `/api/reports/${sent[2].id}/photo`, undefined, other.token)).status).toBe(403);
  });

  test("UJ-05.08 status diubah Admin menjadi Laporan Diverifikasi → Notifikasi baru tersimpan dan dapat dibuka menuju detail", async () => {
    const r = await submitReport(citizen);
    expect((await api("POST", `/api/reports/${r.id}/verify`, {}, adminToken)).status).toBe(200);
    const notes = await notificationsFor(citizen.token, r.id);
    const n = notes.find((x) => x.title === `Laporan ${r.reportNumber} diverifikasi`);
    expect(n).toBeDefined();
    expect(n.isRead).toBe(false);
    expect(n.body).toContain("Admin Polres Sekadau"); // menyebut nama petugas
    const opened = await api("POST", `/api/notifications/${n.id}/read`, {}, citizen.token);
    expect(opened.status).toBe(200);
    expect(opened.body.notification).toMatchObject({ isRead: true, reportId: r.id });
    const d = await detail(citizen, opened.body.notification.reportId);
    expect(d.body.report.status).toBe("VERIFIED");
    // Notifikasi milik orang lain tidak dapat dibuka.
    expect((await api("POST", `/api/notifications/${n.id}/read`, {}, (await newCitizen()).token)).status).toBe(404);
  });
});

// Amandemen 2026-12-02 (permintaan tim mobile): perangkat dan push FCM, akurasi GPS, satu Notifikasi per Warga.
// Push diuji dengan API yang dijalankan memakai FCM tiruan (lihat fcm-mock.ts dan quickstart di test-results.md).
describe("UC-05 amandemen 2026-12-02", () => {
  const deviceToken = (label: string) => `fcm-${label}-${crypto.randomUUID()}`;
  const register = (token: string | undefined, body: unknown) => api("POST", "/api/devices", body, token);
  const devicesOf = (token: string) => db`SELECT user_id, platform FROM devices WHERE token = ${token}`;

  test("UJ-05.09 mendaftarkan perangkat: tanpa sesi 401; token kosong atau platform bukan android 422; dikirim berulang tidak ganda", async () => {
    const c = await newCitizen();
    const t = deviceToken("ulang");
    expect((await register(undefined, { token: t, platform: "android" })).status).toBe(401);
    const empty = await register(c.token, { token: " ", platform: "android" });
    expect(empty.status).toBe(422);
    expect(empty.body.error.fields.token).toBe("Token perangkat wajib diisi");
    const ios = await register(c.token, { token: t, platform: "ios" });
    expect(ios.status).toBe(422);
    expect(ios.body.error.fields.platform).toBe("Platform harus android");
    const first = await register(c.token, { token: t, platform: "android" });
    expect(first.status).toBe(200);
    expect(first.body.message).toBe("Perangkat terdaftar");
    expect((await register(c.token, { token: t, platform: "android" })).status).toBe(200);
    expect(await devicesOf(t)).toEqual([{ user_id: c.id, platform: "android" }]);
    // Petugas juga mendaftarkan perangkat (semua peran aplikasi Android).
    expect((await register(await tokens.policeOfficer(), { token: deviceToken("petugas"), platform: "android" })).status).toBe(200);
  });

  test("UJ-05.10 status berubah → push FCM ke perangkat penerima, title/body sama dengan daftar Notifikasi, data string berisi id, reportId, recipientId, createdAt", async () => {
    const c = await newCitizen();
    const t = deviceToken("isi");
    expect((await register(c.token, { token: t, platform: "android" })).status).toBe(200);
    const r = await submitReport(c);
    expect((await api("POST", `/api/reports/${r.id}/verify`, {}, adminToken)).status).toBe(200);
    const [n] = (await notificationsFor(c.token, r.id)).filter((x) => x.title === `Laporan ${r.reportNumber} diverifikasi`);
    const [push] = await waitForPush(t);
    expect(push).toBeDefined();
    expect(push.projectId).toBe("lapor-api-uji");
    expect(push.authorization).toBe("Bearer uji-access-token");
    expect(push.body).toEqual({
      message: {
        token: t,
        notification: { title: n.title, body: n.body },
        data: { id: n.id, reportId: r.id, recipientId: c.id, createdAt: new Date(n.createdAt).toISOString() },
        android: { priority: "high" },
      },
    });
    for (const v of Object.values(push.body.message.data)) expect(typeof v).toBe("string");
  });

  test("UJ-05.11 token yang sama dikirim akun lain → kaitan dipindah; Notifikasi akun lama tidak lagi sampai ke perangkat itu", async () => {
    const a = await newCitizen();
    const b = await newCitizen();
    const t = deviceToken("pindah");
    expect((await register(a.token, { token: t, platform: "android" })).status).toBe(200);
    expect((await register(b.token, { token: t, platform: "android" })).status).toBe(200);
    expect(await devicesOf(t)).toEqual([{ user_id: b.id, platform: "android" }]);
    const ra = await submitReport(a);
    expect((await api("POST", `/api/reports/${ra.id}/verify`, {}, adminToken)).status).toBe(200);
    const rb = await submitReport(b);
    expect((await api("POST", `/api/reports/${rb.id}/verify`, {}, adminToken)).status).toBe(200);
    await waitForPush(t);
    await Bun.sleep(1500); // beri waktu bila ada push lain yang (keliru) menyusul
    const pushes = fcmMessages.filter((x) => x.body.message.token === t);
    expect(pushes.length).toBe(1);
    expect(pushes[0].body.message.data).toMatchObject({ reportId: rb.id, recipientId: b.id });
  });

  test("UJ-05.12 token perangkat ditolak FCM (UNREGISTERED) → perangkat dihapus dari daftar", async () => {
    const c = await newCitizen();
    const t = `invalid-${crypto.randomUUID()}`;
    expect((await register(c.token, { token: t, platform: "android" })).status).toBe(200);
    const r = await submitReport(c);
    expect((await api("POST", `/api/reports/${r.id}/verify`, {}, adminToken)).status).toBe(200);
    expect((await waitForPush(t)).length).toBe(1);
    for (let i = 0; i < 30 && (await devicesOf(t)).length > 0; i++) await Bun.sleep(100);
    expect(await devicesOf(t)).toEqual([]);
  });

  test("UJ-05.13 detail Warga memuat gpsAccuracy (meter) sesuai yang dikirim; null bila tidak dikirim", async () => {
    const c = await newCitizen();
    const withAcc = await api("POST", "/api/reports", reportForm({ device: freshPoint(), gpsAccuracy: 12.5 }), c.token);
    expect(withAcc.status).toBe(201);
    expect((await detail(c, withAcc.body.report.id)).body.report.gpsAccuracy).toBe(12.5);
    const form = reportForm({ device: freshPoint() });
    form.delete("gpsAccuracy");
    const without = await api("POST", "/api/reports", form, c.token);
    expect(without.status).toBe(201);
    const d = await detail(c, without.body.report.id);
    expect(d.body.report).toHaveProperty("gpsAccuracy");
    expect(d.body.report.gpsAccuracy).toBeNull();
  });

  test("UJ-05.14 Warga punya dua laporan dalam satu Kejadian → satu Notifikasi per perubahan status, reportId = laporan terbarunya", async () => {
    const c = await newCitizen();
    const at = freshPoint();
    const first = await submitReport(c, { at });
    const second = await submitReport(c, { at: north(at, 10) });
    expect(second.isDuplicate).toBe(true);
    const other = await newCitizen();
    const third = await submitReport(other, { at: north(at, 20) });
    expect((await api("POST", `/api/reports/${first.id}/verify`, {}, adminToken)).status).toBe(200);
    const all = (await api("GET", "/api/notifications", undefined, c.token)).body.notifications as any[];
    const verified = all.filter((n) => [first.id, second.id].includes(n.reportId) && n.title.endsWith("diverifikasi"));
    expect(verified.length).toBe(1);
    expect(verified[0]).toMatchObject({ reportId: second.id, title: `Laporan ${second.reportNumber} diverifikasi` });
    // Warga lain pada Kejadian yang sama tetap menerima Notifikasinya sendiri.
    expect((await notificationsFor(other.token, third.id)).filter((n) => n.title.endsWith("diverifikasi")).length).toBe(1);
  });
});
