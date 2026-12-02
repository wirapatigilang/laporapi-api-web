/**
 * Membuat service account Firebase TIRUAN untuk menjalankan API saat pengujian push (bukan kredensial sungguhan).
 * Pemakaian: `bun tests/blackbox/fcm-test-account.ts` lalu jalankan API dengan
 *   FCM_SERVICE_ACCOUNT_FILE=tests/blackbox/fixtures/generated/fcm-service-account.json FCM_API_BASE_URL=http://localhost:3198
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { FCM_PORT } from "./fcm-mock";

const { privateKey } = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["sign", "verify"],
);
const der = Buffer.from(await crypto.subtle.exportKey("pkcs8", privateKey)).toString("base64");
const pem = `-----BEGIN PRIVATE KEY-----\n${der.match(/.{1,64}/g)!.join("\n")}\n-----END PRIVATE KEY-----\n`;
const dir = join(import.meta.dir, "fixtures/generated");
mkdirSync(dir, { recursive: true });
const file = join(dir, "fcm-service-account.json");
await Bun.write(file, JSON.stringify({
  type: "service_account",
  project_id: "lapor-api-uji",
  client_email: "uji@lapor-api-uji.iam.gserviceaccount.com",
  private_key: pem,
  token_uri: `http://localhost:${FCM_PORT}/token`,
}, null, 2));
console.log(file);
