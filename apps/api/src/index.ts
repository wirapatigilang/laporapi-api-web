import { createApp } from "./app";
import { config } from "./config";
import { startAutoCloseJob } from "./services/closure-service";
import { PushService } from "./services/push-service";

createApp().listen(config.port);
startAutoCloseJob();
PushService.start();
console.log(`Lapor Api API berjalan di http://localhost:${config.port}`);
