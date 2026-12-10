import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import type { Job } from "bullmq";

import { type PingResult, SYSTEM_QUEUE, SystemJob } from "./queues.js";

@Processor(SYSTEM_QUEUE)
export class SystemProcessor extends WorkerHost {
  private readonly logger = new Logger(SystemProcessor.name);

  process(job: Job): Promise<PingResult> {
    switch (job.name) {
      case SystemJob.Ping:
        this.logger.log({ jobId: job.id }, "Processed ping job");
        return Promise.resolve({ pong: true, processedAt: new Date().toISOString() });
      default:
        return Promise.reject(new Error(`Unknown job ${job.name}`));
    }
  }
}
