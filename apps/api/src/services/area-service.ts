/**
 * AreaService: pemeriksaan wilayah layanan Kabupaten Sekadau untuk Beranda Warga, sebelum Laporan dibuat
 * (UC-04 amandemen 2026-12-03, permintaan tim mobile butir 7). Memakai GeoService.findDistrict yang sama
 * dengan langkah 6 `POST /api/reports`, sehingga hasilnya selalu sama dengan penolakan OUTSIDE_SERVICE_AREA.
 * Tanpa efek samping: koordinat Warga tidak disimpan dan tidak dicatat.
 */
import { validationError, type FieldErrors } from "../lib/errors";
import { GeoService } from "./geo";

function coordinate(raw: unknown, field: string, label: string, max: number, errors: FieldErrors): number | null {
  const t = typeof raw === "string" ? raw.trim() : "";
  if (!t) {
    errors[field] = `${label} wajib diisi`;
    return null;
  }
  const n = Number(t);
  if (!Number.isFinite(n)) errors[field] = `${label} harus berupa angka`;
  else if (Math.abs(n) > max) errors[field] = `${label} harus di antara -${max} dan ${max}`;
  else return n;
  return null;
}

export const AreaService = {
  async check(query: Record<string, unknown>) {
    const errors: FieldErrors = {};
    const latitude = coordinate(query.lat, "lat", "Lintang", 90, errors);
    const longitude = coordinate(query.lng, "lng", "Bujur", 180, errors);
    if (latitude === null || longitude === null) throw validationError(errors);
    const district = await GeoService.findDistrict({ latitude, longitude });
    return { inside: district !== null, district: district ? { name: district.name } : null };
  },
};
