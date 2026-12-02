import { Elysia } from "elysia";
import { authContext, requireRole } from "../plugins/auth-guard";
import { DeviceService } from "../services/device-service";

/** POST /api/devices: mendaftarkan token FCM perangkat untuk akun yang sedang masuk (semua peran). */
export const deviceRoutes = new Elysia({ prefix: "/api/devices" })
  .use(authContext)
  .post("/", async ({ authUser, authError, body }) => {
    const user = requireRole(authUser, authError);
    return DeviceService.register(user.id, (body ?? {}) as Record<string, unknown>);
  });
