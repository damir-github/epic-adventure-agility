import { Module } from "@nestjs/common";

import { AuthStatusCache } from "../app-auth/auth-status.cache.js";
import { QueueModule } from "../queue/queue.module.js";
import { MaintenanceProcessor, MaintenanceScheduler } from "./maintenance.processor.js";
import { MaintenanceService } from "./maintenance.service.js";

/** Worker side: daily account maintenance jobs (TS §12). */
@Module({
  imports: [QueueModule],
  providers: [MaintenanceService, MaintenanceProcessor, MaintenanceScheduler, AuthStatusCache],
})
export class MaintenanceWorkerModule {}
