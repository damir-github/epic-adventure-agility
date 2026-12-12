import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import type { INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { Queue, QueueEvents } from "bullmq";

import { type PingResult, SYSTEM_QUEUE, SystemJob } from "../src/queue/queues.js";
import { WorkerModule } from "../src/worker.module.js";
import { testConfig } from "./test-config.js";

// Needs the local stack (`pnpm stack:up`).
describe("Worker (integration)", () => {
  const config = testConfig();
  const connection = { url: config.redisUrl };
  let worker: INestApplicationContext;
  let queue: Queue;
  let events: QueueEvents;

  beforeAll(async () => {
    worker = await NestFactory.createApplicationContext(WorkerModule.forRoot(config), {
      logger: false,
    });
    await worker.init();
    queue = new Queue(SYSTEM_QUEUE, { connection });
    events = new QueueEvents(SYSTEM_QUEUE, { connection });
    await events.waitUntilReady();
  });

  afterAll(async () => {
    await Promise.all([queue.close(), events.close()]);
    await worker.close();
  });

  it("processes a ping job", async () => {
    // Kept until the result is read: other test suites run workers too, and a job removed on
    // completion can be gone before `waitUntilFinished` looks it up ("Missing key").
    const job = await queue.add(SystemJob.Ping, {}, { removeOnComplete: false });
    try {
      const result = (await job.waitUntilFinished(events, 10_000)) as PingResult;
      expect(result.pong).toBe(true);
    } finally {
      await job.remove();
    }
  });
});
