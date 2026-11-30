import { Elysia } from "elysia";
import { authContext, requireRole } from "../plugins/auth-guard";
import { loadViewer } from "../services/access";
import { listAssignments } from "../services/assignment-view";
import { Agencies, DispositionService, PoliceOfficers } from "../services/disposition-service";

/** UC-10 Mendisposisikan Laporan dan Menugaskan Petugas Polres — hanya Admin Polres. */
export const dispositionRoutes = new Elysia()
  .use(authContext)
  .get("/api/agencies", async ({ authUser, authError }) => {
    requireRole(authUser, authError, "ADMIN");
    return { agencies: await Agencies.list() };
  })
  // Daftar tugas Petugas Polres dan Petugas Instansi (aplikasi Android, kebutuhan API mobile no. 7)
  .get("/api/assignments", async ({ authUser, authError, query }) => {
    const officer = await loadViewer(requireRole(authUser, authError, "POLICE_OFFICER", "AGENCY_OFFICER"));
    return listAssignments(officer, query as Record<string, string | undefined>);
  })
  .get("/api/police-officers", async ({ authUser, authError }) => {
    requireRole(authUser, authError, "ADMIN");
    return PoliceOfficers.list();
  })
  .post("/api/reports/:id/disposition", async ({ authUser, authError, params, body, set }) => {
    const admin = await loadViewer(requireRole(authUser, authError, "ADMIN"));
    const result = await DispositionService.dispose(admin, params.id, (body ?? {}) as Record<string, unknown>);
    set.status = 201;
    return result;
  });
