import { Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { Redis } from "ioredis";

import { AppConfig } from "../config/config.js";

/**
 * Shared Redis client for caches and counters (BullMQ opens its own connections).
 * The offline queue is off so commands fail fast while Redis is down instead of hanging;
 * ioredis keeps reconnecting in the background.
 */
@Injectable()
export class RedisService extends Redis implements OnModuleInit, OnModuleDestroy {
  constructor(config: AppConfig) {
    super(config.redisUrl, {
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      lazyConnect: true,
    });
    // Errors surface on commands (e.g. the health check); avoid unhandled 'error' events.
    this.on("error", () => undefined);
  }

  /** Connects before the app serves requests; a Redis outage does not stop start-up. */
  async onModuleInit(): Promise<void> {
    await this.connect().catch(() => undefined);
  }

  onModuleDestroy(): void {
    this.disconnect();
  }
}
