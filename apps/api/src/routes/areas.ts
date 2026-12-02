import { Elysia } from "elysia";
import { authContext, requireRole } from "../plugins/auth-guard";
import { AreaService } from "../services/area-service";

/** GET /api/areas/check?lat=&lng= — Warga di dalam wilayah layanan Kabupaten Sekadau? (UC-04 amandemen 2026-12-03) */
export const areaRoutes = new Elysia({ prefix: "/api/areas" })
  .use(authContext)
  .get("/check", async ({ authUser, authError, query, set }) => {
    requireRole(authUser, authError, "CITIZEN");
    set.headers["cache-control"] = "no-store";
    return AreaService.check(query as Record<string, unknown>);
  });
