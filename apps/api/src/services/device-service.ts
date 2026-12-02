/**
 * DeviceService: pendaftaran perangkat Android penerima notifikasi push (UC-05 amandemen 2026-12-02).
 * Dipanggil aplikasi setiap kali pengguna berhasil masuk dan setiap kali aplikasi dibuka dengan sesi tersimpan.
 */
import { sql } from "../db/client";
import { validationError } from "../lib/errors";

export const DEVICE_PLATFORMS = ["android"] as const;
const TOKEN_MAX = 4096;

export const DeviceService = {
  /**
   * Satu token perangkat hanya milik akun yang terakhir masuk: bila token sudah tercatat untuk akun lain,
   * kaitannya dipindah. Token dan akun yang sama dikirim berulang tidak membuat data ganda (idempoten).
   */
  async register(userId: string, body: Record<string, unknown>) {
    const token = typeof body.token === "string" ? body.token.trim() : "";
    const platform = typeof body.platform === "string" ? body.platform.trim().toLowerCase() : "";
    const errors: Record<string, string> = {};
    if (!token) errors.token = "Token perangkat wajib diisi";
    else if (token.length > TOKEN_MAX) errors.token = `Token perangkat maksimal ${TOKEN_MAX} karakter`;
    if (!(DEVICE_PLATFORMS as readonly string[]).includes(platform)) errors.platform = "Platform harus android";
    if (Object.keys(errors).length > 0) throw validationError(errors);
    const [device] = await sql`INSERT INTO devices (token, user_id, platform) VALUES (${token}, ${userId}, ${platform})
      ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform, updated_at = clock_timestamp()
      RETURNING platform, created_at AS "createdAt", updated_at AS "updatedAt"`;
    return { message: "Perangkat terdaftar", device };
  },
};
