// Uji Black Box UC-02 Masuk ke Sistem, lapis web (Halaman Masuk) dengan peramban.
import { afterAll, describe, expect, test } from "bun:test";
import { db, newCitizen, SEED, SEED_PASSWORD, signTestToken } from "../helpers";
import { closeBrowser, openPage, signIn, WEB_URL } from "./browser";

afterAll(closeBrowser);

describe("UC-02 Masuk ke Sistem (web)", () => {
  test("UJ-02.01 Admin Polres masuk dengan data benar → Dasbor Laporan", async () => {
    const page = await openPage();
    await signIn(page, SEED.admin, SEED_PASSWORD);
    expect(new URL(page.url()).pathname).toBe("/dashboard");
    expect(await page.getByRole("heading", { name: "Dasbor Laporan" }).isVisible()).toBe(true);
    expect(await page.getByTestId("user-role").innerText()).toContain("Admin Polres");
  });

  test("UJ-02.02 Petugas Instansi atau Petugas Polres masuk ke web → ditolak (aplikasi mobile hanya untuk petugas)", async () => {
    for (const phone of [SEED.officer, SEED.policeOfficer]) {
      const page = await openPage();
      await signIn(page, phone, SEED_PASSWORD);
      expect(new URL(page.url()).pathname).toBe("/login");
      expect(await page.getByTestId("login-error").innerText()).toBe("Akun ini hanya dapat dipakai di aplikasi Android");
    }
  });

  test("UJ-02.04 kata sandi salah → pesan umum", async () => {
    const page = await openPage();
    await signIn(page, SEED.admin, "salahsalah");
    expect(new URL(page.url()).pathname).toBe("/login");
    expect(await page.getByTestId("login-error").innerText()).toBe("Nomor HP atau kata sandi salah");
  });

  test("UJ-02.05 nomor HP tidak terdaftar → pesan sama dengan UJ-02.04", async () => {
    const page = await openPage();
    await signIn(page, "089999999999", "apapunitu1");
    expect(await page.getByTestId("login-error").innerText()).toBe("Nomor HP atau kata sandi salah");
  });

  test("UJ-02.06 akun nonaktif → 'Akun Anda tidak aktif, hubungi Admin Polres'", async () => {
    const r = await newCitizen();
    // Kondisi awal: akun petugas nonaktif (dibuat dari Warga uji yang diubah perannya menjadi Admin).
    await db`UPDATE users SET role = 'ADMIN', is_active = false WHERE phone_number = ${r.phoneNumber}`;
    const page = await openPage();
    await signIn(page, r.phoneNumber, r.password);
    expect(await page.getByTestId("login-error").innerText()).toBe("Akun Anda tidak aktif, hubungi Admin Polres");
  });

  test("UJ-02.07 akun Warga masuk ke aplikasi web → ditolak", async () => {
    const r = await newCitizen();
    const page = await openPage();
    await signIn(page, r.phoneNumber, r.password);
    expect(new URL(page.url()).pathname).toBe("/login");
    expect(await page.getByTestId("login-error").innerText()).toBe("Akun ini hanya dapat dipakai di aplikasi Android");
  });

  test("UJ-02.09 Admin Polsek masuk dengan nomor HP berawalan +62 → Dasbor Laporan wilayahnya", async () => {
    const page = await openPage();
    await signIn(page, "+62" + SEED.sectorAdmin.slice(1), SEED_PASSWORD);
    expect(new URL(page.url()).pathname).toBe("/dashboard");
    expect(await page.getByTestId("scope-note").innerText()).toContain("Polsek Sekadau Hilir");
    expect(await page.getByTestId("user-role").innerText()).toContain("Admin Polsek");
  });

  test("UJ-02.12 sesi web dengan token kedaluwarsa → kembali ke Halaman Masuk dengan pesan", async () => {
    const [admin] = await db`SELECT id FROM users WHERE phone_number = ${SEED.admin}`;
    const expired = await signTestToken({ sub: admin.id, role: "ADMIN", exp: Math.floor(Date.now() / 1000) - 60 });
    const page = await openPage();
    await page.context().addCookies([{ name: "lapor_session", value: expired, url: WEB_URL }]);
    await page.goto(WEB_URL + "/dashboard");
    expect(new URL(page.url()).pathname).toBe("/login");
    expect(await page.getByRole("status").innerText()).toBe("Sesi berakhir, silakan masuk kembali");
  });

  test("UJ-02.14 Keluar → sesi dihapus, Dasbor tidak bisa dibuka lagi", async () => {
    const page = await openPage();
    await signIn(page, SEED.admin, SEED_PASSWORD);
    await Promise.all([page.waitForURL("**/login"), page.getByRole("button", { name: "Keluar" }).click()]);
    await page.goto(WEB_URL + "/dashboard");
    expect(new URL(page.url()).pathname).toBe("/login");
  });

  test("UJ-02.15 isian yang diketik sebelum halaman selesai dimuat tidak hilang", async () => {
    const page = await openPage();
    await page.goto(WEB_URL + "/login", { waitUntil: "domcontentloaded" });
    await page.getByLabel("Nomor HP").fill(SEED.admin);
    await page.getByLabel("Kata sandi").fill("salahsalah");
    await page.waitForLoadState("networkidle");
    await Promise.all([page.waitForLoadState("networkidle"), page.getByRole("button", { name: "Masuk" }).click()]);
    expect(await page.getByTestId("login-error").innerText()).toBe("Nomor HP atau kata sandi salah");
  });
});
