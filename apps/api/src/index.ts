import { createApp } from "./app";
import { config } from "./config";
import { startAutoCloseJob } from "./services/closure-service";

createApp().listen(config.port);
startAutoCloseJob();
console.log(`Lapor Api API berjalan di http://localhost:${config.port}`);
