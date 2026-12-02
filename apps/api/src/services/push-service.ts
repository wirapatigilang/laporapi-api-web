/**
 * PushService: mengirim setiap Notifikasi yang tersimpan ke perangkat Android penerima lewat
 * Firebase Cloud Messaging (FCM HTTP v1). Permintaan tim mobile 2 Desember 2026 (UC-05 amandemen 2026-12-02).
 *
 * Konfigurasi dari variabel lingkungan (tanpa konfigurasi, push dilewati diam-diam):
 * - FCM_SERVICE_ACCOUNT_FILE: path berkas JSON service account Firebase, atau
 * - FCM_SERVICE_ACCOUNT_JSON: isi JSON service account tersebut.
 * - FCM_API_BASE_URL (opsional, untuk uji): bawaan https://fcm.googleapis.com.
 *
 * Notifikasi diambil dari basis data setelah transaksinya selesai (kolom `pushed_at`), sehingga
 * notifikasi dari transaksi yang dibatalkan tidak pernah dikirim.
 */
import { readFileSync } from "node:fs";
import { sql } from "../db/client";

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri?: string;
}

interface PendingPush {
  id: string;
  recipientId: string;
  reportId: string | null;
  title: string;
  body: string;
  createdAt: Date;
}

const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
const DEFAULT_TOKEN_URI = "https://oauth2.googleapis.com/token";
const POLL_MS = Number(process.env.FCM_POLL_INTERVAL_MS ?? 5000);
/** Notifikasi yang lebih tua dari batas ini tidak dikirim lagi (mis. setelah layanan mati lama). */
const MAX_AGE_MINUTES = 15;

function loadAccount(): ServiceAccount | null {
  try {
    const raw = process.env.FCM_SERVICE_ACCOUNT_JSON?.trim()
      || (process.env.FCM_SERVICE_ACCOUNT_FILE ? readFileSync(process.env.FCM_SERVICE_ACCOUNT_FILE, "utf8") : "");
    if (!raw) return null;
    const account = JSON.parse(raw) as ServiceAccount;
    if (!account.project_id || !account.client_email || !account.private_key) {
      console.error("FCM: service account tidak lengkap (project_id, client_email, private_key); push dimatikan");
      return null;
    }
    return account;
  } catch (e) {
    console.error("FCM: service account tidak dapat dibaca; push dimatikan", e);
    return null;
  }
}

const account = loadAccount();
const apiBase = () => (process.env.FCM_API_BASE_URL ?? "https://fcm.googleapis.com").replace(/\/$/, "");

let cachedToken: { value: string; expiresAt: number } | null = null;
let signingKey: CryptoKey | null = null;

const b64url = (data: string | ArrayBuffer) => Buffer.from(typeof data === "string" ? data : new Uint8Array(data)).toString("base64url");

async function accessToken(a: ServiceAccount): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  signingKey ??= await crypto.subtle.importKey(
    "pkcs8",
    Buffer.from(a.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, ""), "base64"),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const tokenUri = a.token_uri ?? DEFAULT_TOKEN_URI;
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(
    JSON.stringify({ iss: a.client_email, scope: SCOPE, aud: tokenUri, iat: now, exp: now + 3600 }),
  )}`;
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", signingKey, new TextEncoder().encode(unsigned));
  const res = await fetch(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${b64url(signature)}` }),
  });
  if (!res.ok) throw new Error(`FCM: gagal mengambil access token (${res.status})`);
  const json = (await res.json()) as { access_token: string; expires_in?: number };
  cachedToken = { value: json.access_token, expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000 };
  return json.access_token;
}

/** Isi pesan FCM sesuai permintaan tim mobile: title/body sama dengan GET /api/notifications, semua nilai data berupa string. */
export function buildMessage(deviceToken: string, n: PendingPush) {
  return {
    message: {
      token: deviceToken,
      notification: { title: n.title, body: n.body },
      data: {
        id: n.id,
        reportId: n.reportId ?? "",
        recipientId: n.recipientId,
        createdAt: new Date(n.createdAt).toISOString(),
      },
      android: { priority: "high" },
    },
  };
}

async function sendOne(a: ServiceAccount, deviceToken: string, n: PendingPush) {
  const res = await fetch(`${apiBase()}/v1/projects/${a.project_id}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken(a)}`, "Content-Type": "application/json" },
    body: JSON.stringify(buildMessage(deviceToken, n)),
  });
  if (res.ok) return;
  const text = await res.text();
  if (res.status === 401) cachedToken = null;
  // Token perangkat tidak berlaku lagi (aplikasi dihapus atau token diganti): hapus agar tidak dicoba terus.
  if (res.status === 404 || (res.status === 400 && text.includes("registration token"))) {
    await sql`DELETE FROM devices WHERE token = ${deviceToken}`;
    return;
  }
  console.error(`FCM: gagal mengirim notifikasi ${n.id} (${res.status}) ${text.slice(0, 200)}`);
}

let running = false;
let rerun = false;

/** Mengambil Notifikasi yang belum dikirim (setelah transaksinya selesai) lalu mengirimnya ke semua perangkat penerima. */
async function flush() {
  if (!account) return;
  if (running) {
    rerun = true;
    return;
  }
  running = true;
  try {
    do {
      rerun = false;
      const batch: PendingPush[] = await sql`WITH c AS (
          SELECT id FROM notifications
          WHERE pushed_at IS NULL AND created_at > now() - make_interval(mins => ${MAX_AGE_MINUTES})
          ORDER BY created_at LIMIT 100 FOR UPDATE SKIP LOCKED)
        UPDATE notifications n SET pushed_at = clock_timestamp() FROM c WHERE n.id = c.id
        RETURNING n.id, n.recipient_id AS "recipientId", n.report_id AS "reportId", n.title, n.body, n.created_at AS "createdAt"`;
      if (batch.length === 0) break;
      const recipients = [...new Set(batch.map((n) => n.recipientId))];
      const devices: { token: string; userId: string }[] = await sql`SELECT token, user_id AS "userId" FROM devices
        WHERE user_id IN ${sql(recipients)}`;
      for (const n of batch.sort((x, y) => new Date(x.createdAt).getTime() - new Date(y.createdAt).getTime())) {
        for (const d of devices.filter((d) => d.userId === n.recipientId)) {
          await sendOne(account, d.token, n).catch((e) => console.error("FCM:", e));
        }
      }
      if (batch.length === 100) rerun = true;
    } while (rerun);
  } catch (e) {
    console.error("FCM:", e);
  } finally {
    running = false;
  }
}

let scheduled: ReturnType<typeof setTimeout> | null = null;

export const PushService = {
  enabled: () => account !== null,

  /** Dipanggil setiap kali Notifikasi disimpan: pengiriman dijadwalkan sesaat lagi (setelah transaksi selesai). */
  schedule() {
    if (!account || scheduled) return;
    scheduled = setTimeout(() => {
      scheduled = null;
      void flush();
    }, 300);
  },

  /** Pemeriksaan berkala sebagai cadangan (mis. bila transaksi selesai lebih lambat dari jadwal). */
  start() {
    if (!account) {
      console.log("FCM tidak dikonfigurasi: notifikasi push dilewati");
      return;
    }
    setInterval(() => void flush(), POLL_MS);
    console.log(`FCM aktif untuk proyek ${account.project_id}`);
  },
};
