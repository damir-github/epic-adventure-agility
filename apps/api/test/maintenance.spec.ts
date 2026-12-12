import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import type { INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { Queue, QueueEvents } from "bullmq";

import { hashToken } from "../src/common/tokens.js";
import { PrismaService } from "../src/database/prisma.service.js";
import {
  type CleanupTokensResult,
  DEVICE_UNUSED_MS,
  EXPIRED_LINK_GRACE_MS,
  MaintenanceService,
} from "../src/maintenance/maintenance.service.js";
import { MAINTENANCE_QUEUE, MaintenanceJob } from "../src/queue/queues.js";
import { RedisService } from "../src/redis/redis.service.js";
import { WorkerModule } from "../src/worker.module.js";
import { testConfig } from "./test-config.js";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

// Needs the local stack (`pnpm stack:up`). The jobs run with a fixed `now`, and the test rows are
// dated relative to it; rows of other suites are recent, so they are never touched.
describe("Account maintenance jobs (integration)", () => {
  const config = testConfig();
  const connection = { url: config.redisUrl };
  let worker: INestApplicationContext;
  let prisma: PrismaService;
  let redis: RedisService;
  let maintenance: MaintenanceService;
  let queue: Queue;
  let events: QueueEvents;
  const marker = `t${randomUUID().slice(0, 8)}`;

  const ago = (now: Date, ms: number) => new Date(now.getTime() - ms);

  async function createUser(): Promise<string> {
    const user = await prisma.user.create({
      data: {
        email: `${marker}-${randomUUID().slice(0, 8)}@test.example`,
        name: "Ana Handler",
        status: "active",
        passwordHash: "x",
        passwordChangedAt: new Date(),
      },
    });
    return user.id;
  }

  async function createDevice(userId: string, lastSeenAt: Date, revokedAt: Date | null = null) {
    return prisma.device.create({
      data: {
        userId,
        installIdHash: hashToken(randomUUID()),
        platform: "android",
        model: "Pixel 9",
        osVersion: "15",
        appVersion: "1.2.0",
        lastSeenAt,
        revokedAt,
      },
    });
  }

  async function createRefreshToken(deviceId: string, expiresAt: Date) {
    return prisma.refreshToken.create({
      data: { deviceId, tokenHash: hashToken(randomUUID()), familyId: randomUUID(), expiresAt },
    });
  }

  async function createInvitation(userId: string, createdAt: Date, expiresAt: Date) {
    return prisma.invitation.create({
      data: { userId, tokenHash: hashToken(randomUUID()), createdAt, expiresAt },
    });
  }

  async function createReset(userId: string, expiresAt: Date) {
    return prisma.passwordReset.create({
      data: { userId, tokenHash: hashToken(randomUUID()), expiresAt },
    });
  }

  beforeAll(async () => {
    worker = await NestFactory.createApplicationContext(WorkerModule.forRoot(config), {
      logger: false,
    });
    await worker.init();
    prisma = worker.get(PrismaService);
    redis = worker.get(RedisService);
    maintenance = worker.get(MaintenanceService);
    queue = new Queue(MAINTENANCE_QUEUE, { connection });
    events = new QueueEvents(MAINTENANCE_QUEUE, { connection });
    await events.waitUntilReady();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: `${marker}-` } } });
    await Promise.all([queue.close(), events.close()]);
    await worker.close();
  });

  it("schedules both jobs daily", async () => {
    const schedulers = await queue.getJobSchedulers();
    const byName = new Map(schedulers.map((s) => [s.name, s]));
    for (const name of [MaintenanceJob.ReleaseDevices, MaintenanceJob.CleanupTokens]) {
      expect(byName.get(name)).toMatchObject({ pattern: expect.stringMatching(/ \* \* \*$/) });
    }
  });

  describe("devices.release", () => {
    it("signs out devices unused for 60 days, with their refresh tokens", async () => {
      const now = new Date();
      const userId = await createUser();
      const unused = await createDevice(userId, ago(now, DEVICE_UNUSED_MS + MINUTE_MS));
      const unusedToken = await createRefreshToken(unused.id, new Date(now.getTime() + DAY_MS));
      const recent = await createDevice(userId, ago(now, DEVICE_UNUSED_MS - MINUTE_MS));
      const recentToken = await createRefreshToken(recent.id, new Date(now.getTime() + DAY_MS));
      const earlier = ago(now, 70 * DAY_MS);
      const signedOut = await createDevice(userId, ago(now, 80 * DAY_MS), earlier);
      // Warm the status cache with "not revoked": the job must overwrite it.
      await redis.set(`device:${unused.id}`, JSON.stringify({ userId, revoked: false }), "EX", 60);

      const first = await maintenance.releaseDevices(now);
      expect(first.released).toBeGreaterThanOrEqual(1);

      const device = (id: string) => prisma.device.findUniqueOrThrow({ where: { id } });
      const token = (id: string) => prisma.refreshToken.findUniqueOrThrow({ where: { id } });
      expect((await device(unused.id)).revokedAt).toEqual(now);
      expect((await token(unusedToken.id)).revokedAt).toEqual(now);
      expect((await device(recent.id)).revokedAt).toBeNull();
      expect((await token(recentToken.id)).revokedAt).toBeNull();
      expect((await device(signedOut.id)).revokedAt).toEqual(earlier);
      expect(JSON.parse((await redis.get(`device:${unused.id}`))!)).toEqual({
        userId,
        revoked: true,
      });

      // Idempotent: a second run at the same time changes nothing.
      const later = new Date(now.getTime() + 1);
      await maintenance.releaseDevices(later);
      expect((await device(unused.id)).revokedAt).toEqual(now);
      expect((await device(recent.id)).revokedAt).toBeNull();

      // A day later the other device is past 60 days too.
      await maintenance.releaseDevices(new Date(now.getTime() + DAY_MS));
      expect((await device(recent.id)).revokedAt).not.toBeNull();
    });
  });

  describe("tokens.cleanup", () => {
    it("deletes expired refresh tokens and old links, keeping each user's newest invitation", async () => {
      const now = new Date();
      const past = ago(now, EXPIRED_LINK_GRACE_MS + DAY_MS); // expired beyond the grace period
      const recent = ago(now, EXPIRED_LINK_GRACE_MS - DAY_MS); // expired within it

      // Invited user whose newest invitation also expired long ago: it stays.
      const invited = await createUser();
      const replaced = await createInvitation(invited, ago(now, 30 * DAY_MS), past);
      const newestExpired = await createInvitation(invited, ago(now, 20 * DAY_MS), past);
      // User with a valid newest invitation and two older ones.
      const resent = await createUser();
      const oldGone = await createInvitation(resent, ago(now, 20 * DAY_MS), past);
      const oldRecent = await createInvitation(resent, ago(now, 10 * DAY_MS), recent);
      const valid = await createInvitation(
        resent,
        ago(now, DAY_MS),
        new Date(now.getTime() + DAY_MS),
      );

      const resetGone = await createReset(resent, past);
      const resetRecent = await createReset(resent, recent);
      const resetValid = await createReset(resent, new Date(now.getTime() + MINUTE_MS));

      const device = await createDevice(resent, now);
      const tokenExpired = await createRefreshToken(device.id, ago(now, 1));
      const tokenValid = await createRefreshToken(device.id, new Date(now.getTime() + DAY_MS));

      const first = await maintenance.cleanupTokens(now);
      expect(first.invitations).toBeGreaterThanOrEqual(2);
      expect(first.passwordResets).toBeGreaterThanOrEqual(1);
      expect(first.refreshTokens).toBeGreaterThanOrEqual(1);

      const invitationIds = (
        await prisma.invitation.findMany({ where: { userId: { in: [invited, resent] } } })
      ).map((i) => i.id);
      expect(invitationIds.sort()).toEqual([newestExpired.id, oldRecent.id, valid.id].sort());
      expect(invitationIds).not.toContain(replaced.id);
      expect(invitationIds).not.toContain(oldGone.id);

      const resetIds = (await prisma.passwordReset.findMany({ where: { userId: resent } })).map(
        (r) => r.id,
      );
      expect(resetIds.sort()).toEqual([resetRecent.id, resetValid.id].sort());
      expect(resetIds).not.toContain(resetGone.id);

      const tokenIds = (await prisma.refreshToken.findMany({ where: { deviceId: device.id } })).map(
        (t) => t.id,
      );
      expect(tokenIds).toEqual([tokenValid.id]);
      expect(tokenIds).not.toContain(tokenExpired.id);

      // Idempotent: a second run deletes none of the remaining rows.
      await maintenance.cleanupTokens(now);
      expect(await prisma.invitation.count({ where: { userId: { in: [invited, resent] } } })).toBe(
        3,
      );
      expect(await prisma.passwordReset.count({ where: { userId: resent } })).toBe(2);
      expect(await prisma.refreshToken.count({ where: { deviceId: device.id } })).toBe(1);
    });

    it("runs as a queued job in the worker", async () => {
      const job = await queue.add(MaintenanceJob.CleanupTokens, {}, { removeOnComplete: false });
      try {
        const result = (await job.waitUntilFinished(events, 10_000)) as CleanupTokensResult;
        expect(result).toEqual({
          invitations: expect.any(Number),
          passwordResets: expect.any(Number),
          refreshTokens: expect.any(Number),
        });
      } finally {
        await job.remove();
      }
    });
  });
});
