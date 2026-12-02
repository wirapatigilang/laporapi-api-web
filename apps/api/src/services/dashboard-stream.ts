/**
 * DashboardStream: siaran Server-Sent Events ke aplikasi web (UC-06 2a, UC-09; amandemen 2026-12-02).
 * Setiap pelanggan hanya menerima peristiwa yang masuk cakupannya:
 * - `report-created` / `incident-updated`: Kejadian dalam cakupan peran (Admin Polsek hanya Polseknya).
 * - `notification`: jumlah Notifikasi belum dibaca, hanya untuk pemilik akun.
 */
import { sql } from "../db/client";
import type { Viewer } from "./access";

export interface StreamEvent {
  event: "report-created" | "incident-updated";
  incidentId: string;
  reportId: string;
  policeSectorId: string | null;
  agencyIds?: string[];
}

interface Subscriber {
  viewer: Viewer;
  send: (chunk: string) => void;
}

/** Denyut agar koneksi tidak dianggap menganggur oleh tunnel/proxy (Cloudflare memutus setelah ~100 detik). */
const HEARTBEAT_MS = Number(process.env.STREAM_HEARTBEAT_MS ?? 15000);
/** Batas menunggu transaksi Notifikasi selesai; lewat dari ini dianggap dibatalkan. */
const COMMIT_WAIT_MS = 10000;
const COMMIT_POLL_MS = 100;

const subscribers = new Set<Subscriber>();

/** Penyangga peristiwa untuk cadangan tarik berkala (amandemen 2026-12-02 b). */
interface BufferedEvent extends StreamEvent { seq: number }
const BUFFER_SIZE = 500;
const buffer: BufferedEvent[] = [];
let seq = 0;
const encoder = new TextEncoder();

function inScope(viewer: Viewer, e: StreamEvent): boolean {
  if (viewer.role === "ADMIN") return true;
  if (viewer.role === "SECTOR_ADMIN") return !!e.policeSectorId && e.policeSectorId === viewer.policeSectorId;
  return false;
}

const frame = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

async function unreadOf(userId: string): Promise<number> {
  const [row] = await sql`SELECT count(*)::int AS n FROM notifications WHERE recipient_id = ${userId} AND NOT is_read`;
  return row?.n ?? 0;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const DashboardStream = {
  /** Membuka aliran SSE untuk satu pengguna. */
  open(viewer: Viewer): Response {
    let sub: Subscriber | null = null;
    let heartbeat: ReturnType<typeof setInterval> | null = null;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (chunk: string) => {
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            cleanup();
          }
        };
        sub = { viewer, send };
        subscribers.add(sub);
        send(`retry: 3000\n: terhubung\n\n`);
        // Denyut: baris komentar untuk proxy dan peristiwa `ping` agar terlihat oleh EventSource (pengawas klien).
        heartbeat = setInterval(() => send(`: denyut\nevent: ping\ndata: {}\n\n`), HEARTBEAT_MS);
        unreadOf(viewer.id).then((unread) => send(frame("notification", { unread })), () => {});
      },
      cancel() {
        cleanup();
      },
    });
    function cleanup() {
      if (sub) subscribers.delete(sub);
      if (heartbeat) clearInterval(heartbeat);
      sub = null;
    }
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  },

  /** Dipanggil setelah transaksi perubahan Kejadian selesai. */
  broadcast(e: StreamEvent) {
    buffer.push({ ...e, seq: ++seq });
    if (buffer.length > BUFFER_SIZE) buffer.shift();
    const chunk = frame(e.event, { incidentId: e.incidentId, reportId: e.reportId });
    for (const s of subscribers) if (inScope(s.viewer, e)) s.send(chunk);
  },

  /**
   * Cadangan tarik berkala bila SSE tidak sampai ke peramban (mis. Cloudflare quick tunnel).
   * `reset` bila `after` tidak dikenal (API dimulai ulang) atau peristiwa yang diminta sudah terbuang dari penyangga.
   */
  async poll(viewer: Viewer, after: number | null) {
    const oldest = buffer[0]?.seq ?? seq + 1;
    const reset = after !== null && (after > seq || (after < seq && after + 1 < oldest));
    const events = after === null || reset ? [] : buffer
      .filter((e) => e.seq > after && inScope(viewer, e))
      .map((e) => ({ seq: e.seq, event: e.event, data: { incidentId: e.incidentId, reportId: e.reportId } }));
    return { seq, unread: await unreadOf(viewer.id), reset, events };
  },

  /** Mengirim jumlah Notifikasi belum dibaca ke penerima yang sedang terhubung. */
  async notifyUnread(userIds: string[]) {
    const targets = new Set(userIds);
    const connected = [...subscribers].filter((s) => targets.has(s.viewer.id));
    const ids = [...new Set(connected.map((s) => s.viewer.id))];
    for (const id of ids) {
      const chunk = frame("notification", { unread: await unreadOf(id) });
      for (const s of connected) if (s.viewer.id === id) s.send(chunk);
    }
  },

  /**
   * Notifikasi disimpan di dalam transaksi layanan pemanggil. Peristiwa baru dikirim setelah baris itu terlihat
   * oleh koneksi lain (transaksi selesai), sehingga Notifikasi dari transaksi yang dibatalkan tidak pernah disiarkan.
   */
  notifyAfterCommit(rows: { id: string; recipientId: string }[]) {
    const recipients = new Set(rows.map((r) => r.recipientId));
    if (![...subscribers].some((s) => recipients.has(s.viewer.id))) return;
    const ids = rows.map((r) => r.id);
    void (async () => {
      for (let waited = 0; waited < COMMIT_WAIT_MS; waited += COMMIT_POLL_MS) {
        await sleep(COMMIT_POLL_MS);
        try {
          const visible = await sql`SELECT DISTINCT recipient_id AS id FROM notifications WHERE id IN ${sql(ids)}`;
          if (visible.length > 0) return DashboardStream.notifyUnread(visible.map((r: { id: string }) => r.id));
        } catch {
          return;
        }
      }
    })();
  },
};
