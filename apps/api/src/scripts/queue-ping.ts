// Sends a ping job to the worker and waits for its answer: `pnpm --filter @eaa/api queue:ping`.
import { Queue, QueueEvents } from "bullmq";

import { configOrExit } from "../bootstrap.js";
import { type PingResult, SYSTEM_QUEUE, SystemJob } from "../queue/queues.js";

const config = configOrExit();
const connection = { url: config.redisUrl };
const queue = new Queue(SYSTEM_QUEUE, { connection });
const events = new QueueEvents(SYSTEM_QUEUE, { connection });

try {
  await events.waitUntilReady();
  const job = await queue.add(SystemJob.Ping, {}, { removeOnComplete: true, removeOnFail: true });
  const result = (await job.waitUntilFinished(events, 10_000)) as PingResult;
  process.stdout.write(`Worker answered job ${job.id}: ${JSON.stringify(result)}\n`);
} catch (error) {
  process.stderr.write(`No answer from the worker (is it running?): ${String(error)}\n`);
  process.exitCode = 1;
} finally {
  await Promise.all([queue.close(), events.close()]);
}
