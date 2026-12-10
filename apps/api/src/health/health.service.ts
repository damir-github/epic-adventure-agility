import { Injectable } from "@nestjs/common";

import { PrismaService } from "../database/prisma.service.js";
import { RedisService } from "../redis/redis.service.js";

export type CheckStatus = "up" | "down";

export interface HealthReport {
  status: "ok" | "error";
  checks: { database: CheckStatus; redis: CheckStatus };
}

const TIMEOUT_MS = 2000;

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async check(): Promise<HealthReport> {
    const [database, redis] = await Promise.all([
      probe(() => this.prisma.$queryRaw`SELECT 1`),
      probe(() => this.redis.ping()),
    ]);
    return {
      status: database === "up" && redis === "up" ? "ok" : "error",
      checks: { database, redis },
    };
  }
}

async function probe(run: () => Promise<unknown>): Promise<CheckStatus> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS);
  });
  try {
    await Promise.race([run(), timeout]);
    return "up";
  } catch {
    return "down";
  } finally {
    clearTimeout(timer);
  }
}
