/**
 * Layanan FCM tiruan untuk pengujian notifikasi push (UC-05 amandemen 2026-12-02).
 * API dijalankan dengan FCM_API_BASE_URL=http://localhost:3198 dan FCM_SERVICE_ACCOUNT_FILE berisi
 * service account uji dari `bun fcm-test-account.ts` (token_uri mengarah ke layanan ini).
 * Token perangkat yang diawali "invalid-" dijawab 404 UNREGISTERED seperti FCM sungguhan.
 */
export const FCM_PORT = Number(process.env.FCM_PORT ?? 3198);
export let fcmMessages: { projectId: string; authorization: string | null; body: any }[] = [];

let server: ReturnType<typeof Bun.serve> | null = null;
export function startFcmMock() {
  server ??= Bun.serve({
    port: FCM_PORT,
    async fetch(req) {
      const url = new URL(req.url);
      if (req.method === "POST" && url.pathname === "/token") {
        const form = new URLSearchParams(await req.text());
        if (form.get("grant_type") !== "urn:ietf:params:oauth:grant-type:jwt-bearer" || !form.get("assertion")) {
          return Response.json({ error: "invalid_grant" }, { status: 400 });
        }
        return Response.json({ access_token: "uji-access-token", expires_in: 3600, token_type: "Bearer" });
      }
      const m = url.pathname.match(/^\/v1\/projects\/([^/]+)\/messages:send$/);
      if (req.method === "POST" && m) {
        const body = await req.json();
        fcmMessages.push({ projectId: m[1], authorization: req.headers.get("authorization"), body });
        if (String(body?.message?.token ?? "").startsWith("invalid-")) {
          return Response.json({ error: { code: 404, message: "Requested entity was not found.", status: "NOT_FOUND",
            details: [{ "@type": "type.googleapis.com/google.firebase.fcm.v1.FcmError", errorCode: "UNREGISTERED" }] } }, { status: 404 });
        }
        return Response.json({ name: `projects/${m[1]}/messages/${fcmMessages.length}` });
      }
      return new Response("Not Found", { status: 404 });
    },
  });
}
export function stopFcmMock() {
  server?.stop(true);
  server = null;
}

/** Menunggu sampai layanan tiruan menerima pesan untuk token perangkat tertentu (push dikirim tak serempak). */
export async function waitForPush(deviceToken: string, count = 1, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const found = fcmMessages.filter((x) => x.body?.message?.token === deviceToken);
    if (found.length >= count || Date.now() > deadline) return found;
    await Bun.sleep(100);
  }
}
