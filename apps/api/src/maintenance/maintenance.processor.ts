import { InjectQueue, Processor, WorkerHost } from "@nestjs/bullmq";
import { Injectable, Logger, type OnApplicationBootstrap } from "@nestjs/common";
import type { Job, Queue } from "bullmq";

import { MAINTENANCE_QUEUE, MaintenanceJob } from "../queue/queues.js";
import {
  type CleanupTokensResult,
  MaintenanceService,
  type ReleaseDevicesResult,
} from "./maintenance.service.js";

/** Daily schedules (UTC), at a quiet time. */
export const MAINTENANCE_SCHEDULES = [
  { name: MaintenanceJob.ReleaseDevices, pattern: "15 3 * * *" },
  { name: MaintenanceJob.CleanupTokens, pattern: "30 3 * * *" },
] as const;

/** Retries with exponential backoff (TS §12): 1, 2, 4, 8 minutes. */
const JOB_OPTIONS = {
  attempts: 5,
  backoff: { type: "exponential", delay: 60_000 },
  removeOnComplete: 100,
  removeOnFail: 100,
};

@Processor(MAINTENANCE_QUEUE)
export class MaintenanceProcessor extends WorkerHost {
  constructor(private readonly maintenance: MaintenanceService) {
    super();
  }

  process(job: Job): Promise<ReleaseDevicesResult | CleanupTokensResult> {
    const now = new Date();
    switch (job.name) {
      case MaintenanceJob.ReleaseDevices:
        return this.maintenance.releaseDevices(now);
      case MaintenanceJob.CleanupTokens:
        return this.maintenance.cleanupTokens(now);
      default:
        return Promise.reject(new Error(`Unknown job ${job.name}`));
    }
  }
}

/**
 * Registers the daily job schedulers when the worker starts. `upsertJobScheduler` is idempotent,
 * so every worker (and every restart) can do it: there is still one schedule per job.
 */
@Injectable()
export class MaintenanceScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(MaintenanceScheduler.name);

  constructor(@InjectQueue(MAINTENANCE_QUEUE) private readonly queue: Queue) {}

  async onApplicationBootstrap(): Promise<void> {
    for (const { name, pattern } of MAINTENANCE_SCHEDULES) {
      await this.queue.upsertJobScheduler(
        name,
        { pattern, tz: "UTC" },
        { name, opts: JOB_OPTIONS },
      );
    }
    this.logger.log({ jobs: MAINTENANCE_SCHEDULES.map((s) => s.name) }, "Maintenance scheduled");
  }
}
