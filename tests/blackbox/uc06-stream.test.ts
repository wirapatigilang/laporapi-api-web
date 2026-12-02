// Uji Black Box UC-06 amandemen 2026-12-02: pembaruan langsung lewat SSE (spec: specs/004-uc06-dashboard-map/spec.md)
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { api, API_URL, newCitizen } from "./helpers";
import { NANGA_MAHAP, freshPoint } from "./fixtures";
import { closeOpenIncidents, submitReport, tokens, type Citizen } from "./scenario";
import { startFirmsMock, stopFirmsMock } from "./firms-mock";

interface SseEvent { event: string; data: any }

/** Membuka `GET /api/stream` dan mengumpulkan peristiwa serta baris denyut. */
async function openStream(token: string) {
  const controller = new AbortController();
  const res = await fetch(`${API_URL}/api/stream`, { headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" }, signal: controller.signal });
  const events: SseEvent[] = [];
  const comments: { text: string; at: number }[] = [];
  const waiters: (() => void)[] = [];
  if (res.ok && res.body) {
    (async () => {
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += value;
          let i: number;
          while ((i = buf.indexOf("\n\n")) >= 0) {
            const block = buf.slice(0, i);
            buf = buf.slice(i + 2);
            let event = "message";
            let data = "";
            for (const line of block.split("\n")) {
              if (line.startsWith(":")) comments.push({ text: line.slice(1).trim(), at: Date.now() });
              else if (line.startsWith("event:")) event = line.slice(6).trim();
              else if (line.startsWith("data:")) data += line.slice(5).trim();
            }
            if (data) events.push({ event, data: JSON.parse(data) });
            waiters.splice(0).forEach((w) => w());
          }
        }
      } catch {
        /* aliran ditutup */
      }
    })();
  }
  /** Menunggu peristiwa yang memenuhi syarat (setelah indeks `from`). */
  async function waitFor(pred: (e: SseEvent) => boolean, from = 0, timeoutMs = 5000): Promise<SseEvent> {
    const deadline = Date.now() + timeoutMs;
    while (true) {
      const hit = events.slice(from).find(pred);
      if (hit) return hit;
      if (Date.now() > deadline) throw new Error(`peristiwa tidak datang; diterima: ${JSON.stringify(events)}`);
      await new Promise<void>((r) => {
        waiters.push(r);
        setTimeout(r, 100);
      });
    }
  }
  return { res, events, comments, waitFor, close: () => controller.abort() };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let citizen: Citizen;
let adminToken: string;
let sectorToken: string;

beforeAll(async () => {
  startFirmsMock();
  await closeOpenIncidents();
  citizen = await newCitizen();
  adminToken = await tokens.admin();
  sectorToken = await tokens.sectorAdmin();
});
afterAll(() => stopFirmsMock());

describe("UC-06 amandemen 2026-12-02: pembaruan langsung (SSE)", () => {
  test("UJ-06.15 Perubahan Kejadian disiarkan sesuai cakupan peran: verifikasi, cek lapangan, wilayah Polsek lain", async () => {
    const admin = await openStream(adminToken);
    const sector = await openStream(sectorToken);
    await admin.waitFor((e) => e.event === "notification");
    await sector.waitFor((e) => e.event === "notification");

    // Kejadian di wilayah Polsek Sekadau Hilir: kedua admin menerima.
    const local = await submitReport(citizen, { at: freshPoint() });
    const fromA = admin.events.length;
    const fromS = sector.events.length;
    expect((await api("POST", `/api/reports/${local.id}/notes`, { note: "Mohon dicek" }, adminToken)).status).toBe(201);
    await admin.waitFor((e) => e.event === "incident-updated" && e.data.incidentId === local.incidentId, fromA);
    await sector.waitFor((e) => e.event === "incident-updated" && e.data.incidentId === local.incidentId, fromS);
    const beforeVerify = sector.events.length;
    expect((await api("POST", `/api/reports/${local.id}/verify`, {}, adminToken)).status).toBe(200);
    const verified = await sector.waitFor((e) => e.event === "incident-updated" && e.data.incidentId === local.incidentId, beforeVerify);
    expect(verified.data).toEqual({ incidentId: local.incidentId, reportId: local.id });

    // Kejadian di wilayah Polsek lain (Nanga Mahap): Admin Polres menerima, Admin Polsek Sekadau Hilir tidak.
    const other = await submitReport(citizen, { at: freshPoint(NANGA_MAHAP) });
    await admin.waitFor((e) => e.event === "report-created" && e.data.incidentId === other.incidentId);
    const before = sector.events.length;
    expect((await api("POST", `/api/reports/${other.id}/verify`, {}, adminToken)).status).toBe(200);
    await admin.waitFor((e) => e.event === "incident-updated" && e.data.incidentId === other.incidentId);
    await sleep(500);
    expect(sector.events.slice(before).some((e) => e.data.incidentId === other.incidentId)).toBe(false);
    expect(sector.events.some((e) => e.data.incidentId === other.incidentId)).toBe(false);
    admin.close();
    sector.close();
  });

  test("UJ-06.16 Jumlah Notifikasi belum dibaca: saat tersambung, saat Notifikasi baru tersimpan, saat dibaca; tidak bocor ke akun lain", async () => {
    const sector = await openStream(sectorToken);
    const admin = await openStream(adminToken);
    const first = await sector.waitFor((e) => e.event === "notification");
    const unreadNow = ((await api("GET", "/api/notifications", undefined, sectorToken)).body.notifications as any[]).filter((n) => !n.isRead).length;
    expect(first.data.unread).toBeGreaterThanOrEqual(unreadNow); // daftar API dibatasi 100 butir terbaru
    const adminFirst = await admin.waitFor((e) => e.event === "notification");

    // Permintaan cek lapangan oleh Admin Polres: hanya Admin Polsek yang menerima Notifikasi baru.
    const report = await submitReport(citizen, { at: freshPoint() });
    const afterReport = await sector.waitFor((e) => e.event === "notification" && e.data.unread > first.data.unread);
    await admin.waitFor((e) => e.event === "notification" && e.data.unread > adminFirst.data.unread); // Laporan baru juga ke Admin Polres
    const adminFrom = admin.events.length;
    const from = sector.events.length;
    expect((await api("POST", `/api/reports/${report.id}/notes`, { note: "Cek lapangan" }, adminToken)).status).toBe(201);
    const bumped = await sector.waitFor((e) => e.event === "notification", from);
    expect(bumped.data.unread).toBe(afterReport.data.unread + 1);
    await sleep(500);
    expect(admin.events.slice(adminFrom).some((e) => e.event === "notification")).toBe(false);

    // Menandai dibaca: jumlah turun satu.
    const mine = ((await api("GET", "/api/notifications", undefined, sectorToken)).body.notifications as any[]).find((n) => n.reportId === report.id && !n.isRead);
    const readFrom = sector.events.length;
    expect((await api("POST", `/api/notifications/${mine.id}/read`, {}, sectorToken)).status).toBe(200);
    const read = await sector.waitFor((e) => e.event === "notification", readFrom);
    expect(read.data.unread).toBe(bumped.data.unread - 1);
    sector.close();
    admin.close();
  });

  test("UJ-06.17 Aliran mengirim denyut paling lama tiap 15 detik dengan tajuk anti-penyanggaan; tanpa sesi 401, Warga 403", async () => {
    const s = await openStream(adminToken);
    expect(s.res.status).toBe(200);
    expect(s.res.headers.get("content-type")).toContain("text/event-stream");
    expect(s.res.headers.get("cache-control")).toContain("no-transform");
    expect(s.res.headers.get("x-accel-buffering")).toBe("no");
    const start = Date.now();
    while (!s.comments.some((c) => c.text === "denyut") && Date.now() - start < 17000) await sleep(200);
    const beat = s.comments.find((c) => c.text === "denyut");
    expect(beat).toBeDefined();
    expect(beat!.at - start).toBeLessThanOrEqual(16000);
    s.close();

    expect((await fetch(`${API_URL}/api/stream`)).status).toBe(401);
    const asCitizen = await openStream(citizen.token);
    expect(asCitizen.res.status).toBe(403);
    asCitizen.close();
  }, 25000);

  test("UJ-06.19 Cadangan tarik berkala GET /api/stream/poll: peristiwa sesuai cakupan setelah after, unread, reset, hak akses", async () => {
    const start = (await api("GET", "/api/stream/poll", undefined, sectorToken)).body;
    expect(start.events).toEqual([]);
    expect(typeof start.seq).toBe("number");
    expect(typeof start.unread).toBe("number");

    const local = await submitReport(citizen, { at: freshPoint() });
    const other = await submitReport(citizen, { at: freshPoint(NANGA_MAHAP) });
    expect((await api("POST", `/api/reports/${local.id}/verify`, {}, adminToken)).status).toBe(200);

    const sector = (await api("GET", `/api/stream/poll?after=${start.seq}`, undefined, sectorToken)).body;
    expect(sector.reset).toBe(false);
    expect(sector.seq).toBeGreaterThan(start.seq);
    expect(sector.events.map((e: any) => [e.event, e.data.incidentId])).toEqual([
      ["report-created", local.incidentId],
      ["incident-updated", local.incidentId],
    ]);
    expect(sector.events.every((e: any) => e.seq > start.seq)).toBe(true);
    const admin = (await api("GET", `/api/stream/poll?after=${start.seq}`, undefined, adminToken)).body;
    expect(admin.events.some((e: any) => e.data.incidentId === other.incidentId)).toBe(true);
    // Tidak ada yang baru setelah seq terakhir; seq di masa depan (API dimulai ulang) → reset.
    expect((await api("GET", `/api/stream/poll?after=${sector.seq}`, undefined, sectorToken)).body.events).toEqual([]);
    expect((await api("GET", `/api/stream/poll?after=${sector.seq + 1000}`, undefined, sectorToken)).body.reset).toBe(true);

    expect((await api("GET", "/api/stream/poll")).status).toBe(401);
    expect((await api("GET", "/api/stream/poll", undefined, citizen.token)).status).toBe(403);
  });
});
