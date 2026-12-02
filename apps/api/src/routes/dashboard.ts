import { Elysia } from "elysia";
import { sql } from "../db/client";
import { authContext, requireRole } from "../plugins/auth-guard";
import { loadViewer } from "../services/access";
import { GeoService } from "../services/geo";
import { DashboardStream } from "../services/dashboard-stream";
import { listIncidents, parseIncidentFilter } from "../services/report-view";

/** Dasbor web: Admin Polres dan Admin Polsek (requirement mobile v0.7: semua admin di aplikasi web). */
const STAFF = ["ADMIN", "SECTOR_ADMIN"] as const;

export const dashboardRoutes = new Elysia({ prefix: "/api" })
  .use(authContext)
  // UC-06 langkah 2–3, alternate 1a, 2b
  .get("/incidents", async ({ authUser, authError, query }) => {
    const viewer = await loadViewer(requireRole(authUser, authError, ...STAFF));
    const filter = parseIncidentFilter(query as Record<string, string | undefined>);
    return { incidents: await listIncidents(viewer, filter) };
  })
  // UC-06 alternate 2a
  .get("/stream", async ({ authUser, authError }) => {
    const viewer = await loadViewer(requireRole(authUser, authError, ...STAFF));
    return DashboardStream.open(viewer);
  })
  // Amandemen 2026-12-02 b: cadangan tarik berkala bila SSE tidak sampai
  .get("/stream/poll", async ({ authUser, authError, query }) => {
    const viewer = await loadViewer(requireRole(authUser, authError, ...STAFF));
    const raw = (query as Record<string, string | undefined>).after;
    const after = raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : null;
    return DashboardStream.poll(viewer, after);
  })
  // Pilihan saringan kecamatan/Polsek
  .get("/districts", async ({ authUser, authError }) => {
    requireRole(authUser, authError, ...STAFF);
    const districts = await sql`SELECT d.id, d.code, d.name, d.police_sector_id AS "policeSectorId", p.name AS "policeSectorName"
      FROM districts d LEFT JOIN police_sectors p ON p.id = d.police_sector_id ORDER BY d.name`;
    return { districts };
  })
  // UC-06: batas kecamatan untuk lapisan peta (GeoJSON, disederhanakan untuk tampilan)
  .get("/districts/boundaries", async ({ authUser, authError }) => {
    requireRole(authUser, authError, ...STAFF);
    return GeoService.districtBoundaries();
  })
  .get("/police-sectors", async ({ authUser, authError }) => {
    requireRole(authUser, authError, ...STAFF);
    return { policeSectors: await sql`SELECT id, name FROM police_sectors ORDER BY name` };
  });
