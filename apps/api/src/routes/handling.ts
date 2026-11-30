import { Elysia } from "elysia";
import { authContext, requireRole } from "../plugins/auth-guard";
import { loadViewer } from "../services/access";
import { ClosureService } from "../services/closure-service";
import { HandlingService } from "../services/handling-service";
import { ResolutionService } from "../services/resolution-service";

export const handlingRoutes = new Elysia()
  .use(authContext)
  // UC-11 dan UC-12: Petugas Polres yang ditugaskan (`nextStatus` IN_PROGRESS atau RESOLVED)
  .post("/api/reports/:id/status", async ({ authUser, authError, params, body }) => {
    const user = await loadViewer(requireRole(authUser, authError, "POLICE_OFFICER"));
    return HandlingService.update(user, params.id, (body ?? {}) as Record<string, unknown>);
  })
  // UC-12 (bentuk singkat)
  .post("/api/reports/:id/resolve", async ({ authUser, authError, params, body }) => {
    const user = await loadViewer(requireRole(authUser, authError, "POLICE_OFFICER"));
    const b = (body ?? {}) as Record<string, unknown>;
    const note = typeof b.note === "string" && b.note.trim() ? b.note.trim().slice(0, 500) : null;
    return ResolutionService.markResolved(user, params.id, note);
  })
  // UC-13: Warga pelapor menyatakan pemadaman selesai
  .post("/api/reports/:id/close", async ({ authUser, authError, params }) => {
    const citizen = await loadViewer(requireRole(authUser, authError, "CITIZEN"));
    return ClosureService.close(citizen, params.id);
  });
