import { Injectable, Logger } from "@nestjs/common";

import { PrismaService } from "../database/prisma.service.js";
import { RedisService } from "../redis/redis.service.js";
import { passwordEpoch } from "./app-tokens.js";

/** Cache lifetime; every change also writes the cache, so this only bounds stale entries. */
export const STATUS_TTL_S = 60;

/** What every app request needs to know about its user (TS §6.2). */
export interface UserStatusEntry {
  /** `missing` for a deleted user. */
  status: "invited" | "active" | "blocked" | "missing";
  /** `password_changed_at` in epoch seconds, as in the `pwd` claim. */
  pwd: number;
}

/** What every app request needs to know about its device. */
export interface DeviceStatusEntry {
  /** Owner; `null` for a deleted device. */
  userId: string | null;
  revoked: boolean;
}

const userKey = (id: string) => `user:${id}`;
const deviceKey = (id: string) => `device:${id}`;

/**
 * Redis cache `user:{id}` and `device:{id}` of TS §6.2, read on every app request.
 *
 * Every change writes the new value (after the database commit), and a miss fills the cache only
 * if no value is there yet (`SET NX`). So a request that read the database just before a change
 * cannot put the old value back: blocking, signing out and password changes take effect on the
 * next request. Without Redis, every read goes to the database.
 */
@Injectable()
export class AuthStatusCache {
  private readonly logger = new Logger(AuthStatusCache.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async user(id: string): Promise<UserStatusEntry> {
    const cached = await this.get<UserStatusEntry>(userKey(id));
    if (cached) return cached;
    const entry = await this.loadUser(id);
    await this.fill(userKey(id), entry);
    return entry;
  }

  async device(id: string): Promise<DeviceStatusEntry> {
    const cached = await this.get<DeviceStatusEntry>(deviceKey(id));
    if (cached) return cached;
    const entry = await this.loadDevice(id);
    await this.fill(deviceKey(id), entry);
    return entry;
  }

  /** Call after every committed change of a user's status or password. */
  async userChanged(id: string): Promise<void> {
    await this.write(userKey(id), await this.loadUser(id));
  }

  /** Call after every committed change of a device (signing out). */
  async devicesChanged(ids: readonly string[]): Promise<void> {
    await Promise.all(ids.map(async (id) => this.write(deviceKey(id), await this.loadDevice(id))));
  }

  private async loadUser(id: string): Promise<UserStatusEntry> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { status: true, passwordChangedAt: true },
    });
    return user
      ? { status: user.status, pwd: passwordEpoch(user.passwordChangedAt) }
      : { status: "missing", pwd: 0 };
  }

  private async loadDevice(id: string): Promise<DeviceStatusEntry> {
    const device = await this.prisma.device.findUnique({
      where: { id },
      select: { userId: true, revokedAt: true },
    });
    return device
      ? { userId: device.userId, revoked: device.revokedAt !== null }
      : { userId: null, revoked: true };
  }

  private async get<T>(key: string): Promise<T | undefined> {
    try {
      const value = await this.redis.get(key);
      return value === null ? undefined : (JSON.parse(value) as T);
    } catch {
      return undefined;
    }
  }

  private async fill(key: string, value: object): Promise<void> {
    try {
      await this.redis.set(key, JSON.stringify(value), "EX", STATUS_TTL_S, "NX");
    } catch {
      // Redis unavailable: the next request reads the database again.
    }
  }

  private async write(key: string, value: object): Promise<void> {
    try {
      await this.redis.set(key, JSON.stringify(value), "EX", STATUS_TTL_S);
    } catch (error) {
      // Redis unavailable: try to drop the old entry; otherwise it expires within the TTL.
      this.logger.warn({ key, err: error }, "Could not update the status cache");
      await this.redis.del(key).catch(() => undefined);
    }
  }
}
