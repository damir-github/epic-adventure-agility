import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";

import { AppConfig } from "../config/config.js";
import { EMAIL_QUEUE, MAINTENANCE_QUEUE, SYSTEM_QUEUE } from "./queues.js";

/** BullMQ connection and queue registrations, shared by the API and the worker. */
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({ connection: { url: config.redisUrl } }),
    }),
    BullModule.registerQueue(
      { name: SYSTEM_QUEUE },
      { name: EMAIL_QUEUE },
      { name: MAINTENANCE_QUEUE },
    ),
  ],
  exports: [BullModule],
})
export class QueueModule {}
