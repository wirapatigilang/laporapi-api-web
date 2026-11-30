import { Elysia } from "elysia";
import { authContext, requireRole } from "../plugins/auth-guard";
import { loadViewer } from "../services/access";
import { SectorPriorityService } from "../services/priority-service";

const body = (b: unknown) => (b ?? {}) as Record<string, unknown>;

/** UC-09 Menetapkan Prioritas dan Mengerahkan Personel Polsek — hanya Admin Polsek. */
export const sectorRoutes = new Elysia()
  .use(authContext)
  .get("/api/sector-personnel", async ({ authUser, authError }) => {
    const admin = await loadViewer(requireRole(authUser, authError, "SECTOR_ADMIN"));
    return SectorPriorityService.listPersonnel(admin);
  })
  .post("/api/reports/:id/priority", async ({ authUser, authError, params, body: b }) => {
    const admin = await loadViewer(requireRole(authUser, authError, "SECTOR_ADMIN"));
    return SectorPriorityService.setPriority(admin, params.id, body(b));
  })
  .post("/api/reports/:id/sector-personnel", async ({ authUser, authError, params, body: b, set }) => {
    const admin = await loadViewer(requireRole(authUser, authError, "SECTOR_ADMIN"));
    const result = await SectorPriorityService.assignPersonnel(admin, params.id, body(b));
    set.status = 201;
    return result;
  })
  .post("/api/reports/:id/sector-personnel/withdraw", async ({ authUser, authError, params, body: b }) => {
    const admin = await loadViewer(requireRole(authUser, authError, "SECTOR_ADMIN"));
    return SectorPriorityService.withdrawPersonnel(admin, params.id, body(b));
  });
