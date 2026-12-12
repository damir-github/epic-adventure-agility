import { randomUUID } from "node:crypto";

import { HttpStatus, Injectable, Logger } from "@nestjs/common";

import { AppException } from "../common/errors.js";
import { verifyPassword } from "../common/passwords.js";
import { hashToken, newToken } from "../common/tokens.js";
import { PrismaService } from "../database/prisma.service.js";
import type { Device, Prisma } from "../generated/prisma/client.js";
import type {
  AppLoginRequest,
  AuthTokens,
  DeviceLimitDetails,
  DeviceRegistration,
} from "./app-auth.dto.js";
import { AppTokens, passwordEpoch } from "./app-tokens.js";
import { DEVICE_LIMIT, DevicesService, toDeviceInfo } from "./devices.service.js";

/**
 * A refresh token is valid this long after it was issued. Every refresh issues a new one, so a
 * device in use never expires; one unused this long is released (TS §6.2, FR-AUTH-06).
 */
export const REFRESH_TOKEN_TTL_MS = 60 * 24 * 60 * 60 * 1000;

/** Refresh tokens are 32 random bytes in base64url (see `newToken`). */
const TOKEN_FORMAT = /^[\w-]{43}$/;

/** The install ID is stored only as this hash; salted with the user ID, so not linkable. */
export function installIdHash(userId: string, installId: string): string {
  return hashToken(`${userId}:${installId}`);
}

const invalidCredentials = () =>
  new AppException(
    "INVALID_CREDENTIALS",
    "Email or password is not correct.",
    HttpStatus.UNAUTHORIZED,
  );

const invalidRefreshToken = () =>
  new AppException(
    "REFRESH_TOKEN_INVALID",
    "The refresh token is not valid. Sign in again.",
    HttpStatus.UNAUTHORIZED,
  );

type LoginOutcome =
  { kind: "signedIn"; device: Device; refreshToken: string } | { kind: "limit"; devices: Device[] };

/** App sign-in with device registration and refresh-token rotation (TS §6.2, §6.3). */
@Injectable()
export class AppAuthService {
  private readonly logger = new Logger(AppAuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: AppTokens,
    private readonly devices: DevicesService,
  ) {}

  /**
   * Checks the password and registers the device. A 4th device gets `409 DEVICE_LIMIT_REACHED`
   * with the signed-in devices and a login ticket to sign one of them out (FR-AUTH-06/07).
   */
  async login(body: AppLoginRequest): Promise<AuthTokens> {
    const user = await this.prisma.user.findUnique({ where: { email: body.email } });
    // Invited users have no password hash yet, so they fail here like unknown emails.
    const ok = await verifyPassword(user?.passwordHash ?? undefined, body.password);
    if (!user || !ok) throw invalidCredentials();
    if (user.status === "blocked") throw accountBlocked();
    if (user.status !== "active") throw invalidCredentials();

    const outcome = await this.registerDevice(user.id, body.device);
    if (outcome.kind === "limit") {
      const ticket = await this.tokens.signLoginTicket(user.id);
      const details: DeviceLimitDetails = {
        devices: outcome.devices.map((d) => toDeviceInfo(d)),
        loginTicket: ticket.token,
        loginTicketExpiresAt: ticket.expiresAt.toISOString(),
      };
      throw new AppException(
        "DEVICE_LIMIT_REACHED",
        `Signed in on ${DEVICE_LIMIT} devices already. Sign one out to continue.`,
        HttpStatus.CONFLICT,
        { ...details },
      );
    }
    this.logger.log({ userId: user.id, deviceId: outcome.device.id }, "App sign-in");
    return this.issue(user.id, user.passwordChangedAt, outcome.device.id, outcome.refreshToken);
  }

  /**
   * Exchanges a refresh token for new tokens. Each token works once: presenting a used one
   * again means it was copied, so the device is signed out (reuse detection, TS §6.2).
   */
  async refresh(refreshToken: string): Promise<AuthTokens> {
    if (!TOKEN_FORMAT.test(refreshToken)) throw invalidRefreshToken();
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(refreshToken) },
      include: { device: { include: { user: true } } },
    });
    if (!row || row.revokedAt) throw invalidRefreshToken();
    if (row.usedAt) return this.reuseDetected(row.deviceId);

    const { device } = row;
    const now = new Date();
    if (row.expiresAt <= now || device.revokedAt || device.user.status !== "active") {
      throw invalidRefreshToken();
    }

    const next = newToken();
    const rotated = await this.prisma.$transaction(async (tx) => {
      // Conditional: of two requests with the same token only one gets through.
      const used = await tx.refreshToken.updateMany({
        where: { id: row.id, usedAt: null, revokedAt: null },
        data: { usedAt: now },
      });
      if (used.count === 0) return false;
      await tx.refreshToken.create({
        data: {
          deviceId: device.id,
          tokenHash: hashToken(next),
          familyId: row.familyId,
          expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
        },
      });
      return true;
    });
    if (!rotated) return this.reuseDetected(row.deviceId);

    await this.devices.touch(device.id, now.getTime());
    return this.issue(device.userId, device.user.passwordChangedAt, device.id, next);
  }

  /** Signs the calling device out and frees its place (FR-AUTH-06). */
  async logout(userId: string, deviceId: string): Promise<void> {
    await this.devices.signOut(userId, deviceId, "logout");
  }

  private async reuseDetected(deviceId: string): Promise<never> {
    this.logger.warn({ deviceId }, "Refresh token reused; signing the device out");
    await this.devices.revoke(deviceId, "refresh-token-reuse");
    throw invalidRefreshToken();
  }

  /**
   * Finds or creates the device row and issues a refresh token of a new family. Runs with the
   * user row locked, so parallel sign-ins never get past the limit (TS §4.1).
   */
  private registerDevice(userId: string, registration: DeviceRegistration): Promise<LoginOutcome> {
    const hash = installIdHash(userId, registration.installId);
    const now = new Date();
    const details = {
      platform: registration.platform,
      model: registration.model,
      osVersion: registration.osVersion,
      appVersion: registration.appVersion,
      lastSeenAt: now,
    } satisfies Prisma.DeviceUpdateInput;

    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ status: string }[]>`
        SELECT status::text AS status FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
      // Blocked or deleted between the password check and the lock.
      if (locked[0]?.status !== "active") throw invalidCredentials();

      const existing = await tx.device.findUnique({
        where: { userId_installIdHash: { userId, installIdHash: hash } },
      });
      let device: Device;
      if (existing && !existing.revokedAt) {
        // The same install signs in again (e.g. after reinstalling): it keeps its place, and
        // the tokens of its previous sign-in stop working.
        device = await tx.device.update({ where: { id: existing.id }, data: details });
        await tx.refreshToken.updateMany({
          where: { deviceId: device.id, revokedAt: null },
          data: { revokedAt: now },
        });
      } else {
        const active = await tx.device.findMany({
          where: { userId, revokedAt: null },
          orderBy: { lastSeenAt: "desc" },
        });
        if (active.length >= DEVICE_LIMIT) return { kind: "limit", devices: active };
        // A signed-out install gets a new row (and ID), so its old access tokens stay invalid.
        if (existing) await tx.device.delete({ where: { id: existing.id } });
        device = await tx.device.create({ data: { ...details, userId, installIdHash: hash } });
      }

      const refreshToken = newToken();
      await tx.refreshToken.create({
        data: {
          deviceId: device.id,
          tokenHash: hashToken(refreshToken),
          familyId: randomUUID(),
          expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
        },
      });
      return { kind: "signedIn", device, refreshToken };
    });
  }

  /**
   * New tokens for a device that stays signed in after a password change: its earlier refresh
   * tokens stop working, and a new family starts (FR-AUTH-08).
   */
  async renewSession(
    userId: string,
    passwordChangedAt: Date,
    deviceId: string,
  ): Promise<AuthTokens> {
    const now = new Date();
    const refreshToken = newToken();
    await this.prisma.$transaction([
      this.prisma.refreshToken.updateMany({
        where: { deviceId, revokedAt: null },
        data: { revokedAt: now },
      }),
      this.prisma.refreshToken.create({
        data: {
          deviceId,
          tokenHash: hashToken(refreshToken),
          familyId: randomUUID(),
          expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
        },
      }),
    ]);
    return this.issue(userId, passwordChangedAt, deviceId, refreshToken);
  }

  private async issue(
    userId: string,
    passwordChangedAt: Date | null,
    deviceId: string,
    refreshToken: string,
  ): Promise<AuthTokens> {
    const access = await this.tokens.signAccessToken({
      sub: userId,
      did: deviceId,
      pwd: passwordEpoch(passwordChangedAt),
    });
    return {
      accessToken: access.token,
      accessTokenExpiresAt: access.expiresAt.toISOString(),
      refreshToken,
      deviceId,
    };
  }
}

function accountBlocked(): AppException {
  return new AppException(
    "ACCOUNT_BLOCKED",
    "This account is blocked. Contact the school.",
    HttpStatus.FORBIDDEN,
  );
}
