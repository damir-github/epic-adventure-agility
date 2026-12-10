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
    const job = await queue.add(SystemJob.Ping, {}, { removeOnComplete: true });
    const result = (await job.waitUntilFinished(events, 10_000)) as PingResult;
    expect(result.pong).toBe(true);
  });
});
