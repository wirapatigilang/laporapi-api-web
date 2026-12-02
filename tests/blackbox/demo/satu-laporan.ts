/**
 * Demo pembaruan langsung (UC-06 amandemen 2026-12-02): biarkan Dasbor web terbuka sebagai Admin Polres,
 * lalu jalankan skrip ini. Satu Warga contoh mengirim satu laporan di Sekadau Hilir; 10 detik kemudian
 * Admin Polres (akun seed) memverifikasinya. Dasbor harus menampilkan laporan baru lalu status
 * Laporan Diverifikasi tanpa dimuat ulang. Bukan uji otomatis.
 *
 * Jalankan saat API hidup:  bun run demo:satu-laporan   (API_URL bawaan http://localhost:3000)
 */
import { jpegWithoutGps, reportForm, SEKADAU_HILIR } from "../fixtures";

const API_URL = process.env.API_URL ?? "http://localhost:3000";
const ADMIN_PHONE = process.env.ADMIN_PHONE ?? "081100000001";
const ADMIN_PASSWORD = process.env.SEED_PASSWORD ?? "LaporApi#2026";
const WAIT_SECONDS = Number(process.env.WAIT_SECONDS ?? 10);

async function call(method: string, path: string, body?: FormData | object, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData)) headers["content-type"] = "application/json";
  const res = await fetch(API_URL + path, { method, headers, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
}

const phoneNumber = "0899" + String(Date.now()).slice(-7) + Math.floor(Math.random() * 10);
const reg = await call("POST", "/api/auth/register", { name: "Warga Demo", phoneNumber, password: "rahasia123", address: "Desa Demo, Sekadau Hilir" });
if (reg.status !== 201 && reg.status !== 200) throw new Error(`Gagal mendaftarkan Warga: ${reg.status} ${JSON.stringify(reg.body)}`);
const citizen = await call("POST", "/api/auth/login", { phoneNumber, password: "rahasia123", channel: "android" });

// Titik digeser acak (±500 m) agar tidak tergabung dengan Kejadian sebelumnya sebagai laporan ganda.
const at = {
  latitude: SEKADAU_HILIR.latitude + (Math.random() - 0.5) * 0.009,
  longitude: SEKADAU_HILIR.longitude + (Math.random() - 0.5) * 0.009,
};
const sent = await call("POST", "/api/reports", reportForm({ photo: jpegWithoutGps(), device: at, description: "Demo pembaruan langsung" }), citizen.body.token);
if (sent.status !== 201) throw new Error(`Laporan gagal: ${sent.status} ${JSON.stringify(sent.body)}`);
const report = sent.body.report;
console.log(`1. Laporan ${report.reportNumber} terkirim (Laporan Diterima). Lihat Dasbor: baris baru bertanda "baru".`);

for (let s = WAIT_SECONDS; s > 0; s--) {
  process.stdout.write(`\r   Verifikasi dalam ${s} detik… `);
  await Bun.sleep(1000);
}
const admin = await call("POST", "/api/auth/login", { phoneNumber: ADMIN_PHONE, password: ADMIN_PASSWORD, channel: "web" });
const verified = await call("POST", `/api/reports/${report.id}/verify`, {}, admin.body.token);
if (verified.status !== 200) throw new Error(`Verifikasi gagal: ${verified.status} ${JSON.stringify(verified.body)}`);
console.log(`\n2. ${report.reportNumber} diverifikasi Admin Polres. Lihat Dasbor: status menjadi Laporan Diverifikasi.`);
