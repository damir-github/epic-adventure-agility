import { HttpStatus, Injectable, Logger } from "@nestjs/common";

import { AppException } from "../common/errors.js";
import { PrismaService } from "../database/prisma.service.js";
import type { Device } from "../generated/prisma/client.js";
import { RedisService } from "../redis/redis.service.js";
import type { DeviceInfo, DeviceList } from "./app-auth.dto.js";
import { AuthStatusCache } from "./auth-status.cache.js";

/** Devices a user can be signed in on at a time (FR-AUTH-06; fixed in the MVP). */
export const DEVICE_LIMIT = 3;
/** `last_seen_at` is written at most this often per device (TS §6.3). */
export const LAST_SEEN_INTERVAL_MS = 10 * 60 * 1000;

/** Signed-in devices: listing, signing out, last use (TS §6.3, FR-AUTH-06/07). */
@Injectable()
export class DevicesService {
  private readonly logger = new Logger(DevicesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly status: AuthStatusCache,
  ) {}

  async list(userId: string, currentDeviceId?: string): Promise<DeviceList> {
    const devices = await this.prisma.device.findMany({
      where: { userId, revokedAt: null },
      orderBy: { lastSeenAt: "desc" },
    });
    return { items: devices.map((d) => toDeviceInfo(d, currentDeviceId)), limit: DEVICE_LIMIT };
  }

  /**
   * Signs a device of the user out: it stops counting towards the limit and its refresh tokens
   * stop working. Signing out a device that is already signed out does nothing.
   */
  async signOut(userId: string, deviceId: string, reason: string): Promise<void> {
    const device = await this.prisma.device.findFirst({ where: { id: deviceId, userId } });
    if (!device) {
      throw new AppException("DEVICE_NOT_FOUND", "No such device.", HttpStatus.NOT_FOUND);
    }
    await this.revoke(deviceId, reason);
  }

  /**
   * Revokes a device and all its refresh tokens. Its next request fails: the status cache is
   * updated before this returns (TS §6.2).
   */
  async revoke(deviceId: string, reason: string): Promise<void> {
    const now = new Date();
    const revoked = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.device.updateMany({
        where: { id: deviceId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.refreshToken.updateMany({
        where: { deviceId, revokedAt: null },
        data: { revokedAt: now },
      });
      return count > 0;
    });
    await this.status.devicesChanged([deviceId]);
    if (revoked) this.logger.log({ deviceId, reason }, "Device signed out");
  }

  /**
   * Revokes every device of a user (blocking, password reset), or every device but `exceptId`
   * (password change). Returns how many.
   */
  async revokeAll(userId: string, reason: string, exceptId?: string): Promise<number> {
    const now = new Date();
    const ids = await this.prisma.$transaction(async (tx) => {
      const active = await tx.device.findMany({
        where: { userId, revokedAt: null, ...(exceptId && { id: { not: exceptId } }) },
        select: { id: true },
      });
      const deviceIds = active.map((d) => d.id);
      await tx.device.updateMany({
        where: { id: { in: deviceIds }, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.refreshToken.updateMany({
        where: { deviceId: { in: deviceIds }, revokedAt: null },
        data: { revokedAt: now },
      });
      return deviceIds;
    });
    await this.status.devicesChanged(ids);
    if (ids.length > 0)
      this.logger.log({ userId, count: ids.length, reason }, "Devices signed out");
    return ids.length;
  }

  /**
   * Records that the device was used. Writes `last_seen_at` at most every 10 minutes per device:
   * a Redis key skips the database in between, and the update itself is conditional, so the
   * limit also holds when Redis is down.
   */
  async touch(deviceId: string, now = Date.now()): Promise<void> {
    try {
      const first = await this.redis.set(
        `device-seen:${deviceId}`,
        "1",
        "PX",
        LAST_SEEN_INTERVAL_MS,
        "NX",
      );
      if (first === null) return;
    } catch {
      // Redis unavailable: fall through to the conditional update.
    }
    await this.prisma.device.updateMany({
      where: {
        id: deviceId,
        revokedAt: null,
        lastSeenAt: { lte: new Date(now - LAST_SEEN_INTERVAL_MS) },
      },
      data: { lastSeenAt: new Date(now) },
    });
  }
}

export function toDeviceInfo(device: Device, currentDeviceId?: string): DeviceInfo {
  return {
    id: device.id,
    platform: device.platform,
    model: device.model,
    osVersion: device.osVersion,
    appVersion: device.appVersion,
    lastSeenAt: device.lastSeenAt.toISOString(),
    signedInAt: device.createdAt.toISOString(),
    current: device.id === currentDeviceId,
  };
}
