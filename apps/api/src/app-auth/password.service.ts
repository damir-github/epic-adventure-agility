import { HttpStatus, Injectable, Logger } from "@nestjs/common";

import { AppException } from "../common/errors.js";
import {
  assertPasswordAllowed,
  hashPassword,
  nextPasswordChangedAt,
  verifyPassword,
} from "../common/passwords.js";
import { hashToken, newToken } from "../common/tokens.js";
import { AppConfig } from "../config/config.js";
import { PrismaService } from "../database/prisma.service.js";
import { EmailService } from "../email/email.service.js";
import { maskEmail } from "../email/mask-email.js";
import type { PasswordReset, User } from "../generated/prisma/client.js";
import type { AuthTokens, PasswordResetInfo } from "./app-auth.dto.js";
import { AppAuthService } from "./app-auth.service.js";
import { AuthStatusCache } from "./auth-status.cache.js";
import { DevicesService } from "./devices.service.js";

/** Reset links are valid for 1 hour (FR-AUTH-02). */
export const RESET_TTL_MS = 60 * 60 * 1000;

/** Tokens are 32 random bytes in base64url (see `newToken`). */
const TOKEN_FORMAT = /^[\w-]{43}$/;

/** Forgotten password by email, and password change in the app (TS §6.1, FR-AUTH-02/08). */
@Injectable()
export class PasswordService {
  private readonly logger = new Logger(PasswordService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly email: EmailService,
    private readonly devices: DevicesService,
    private readonly status: AuthStatusCache,
    private readonly auth: AppAuthService,
  ) {}

  /**
   * Emails a reset link to an active user. Says nothing about whether the email exists: the
   * caller always answers 202 (no account enumeration).
   */
  async forgot(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user?.status !== "active") {
      this.logger.log({ email: maskEmail(email) }, "Password reset for no active account");
      return;
    }
    const token = newToken();
    const now = Date.now();
    await this.prisma.passwordReset.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        createdAt: new Date(now),
        expiresAt: new Date(now + RESET_TTL_MS),
      },
    });
    this.logger.log({ userId: user.id }, "Password reset requested");
    await this.email.send("password-reset", user.email, {
      name: user.name,
      link: `${this.config.accountUrl}/reset/${token}`,
    });
  }

  async resetInfo(token: string): Promise<PasswordResetInfo> {
    const { user, expiresAt } = await this.validReset(token);
    return { email: user.email, expiresAt: expiresAt.toISOString() };
  }

  /**
   * Sets the new password, uses up the link (and the user's other open links) and signs the
   * user out on all devices (FR-AUTH-08).
   */
  async reset(token: string, password: string): Promise<void> {
    const reset = await this.validReset(token);
    assertPasswordAllowed(password);
    const passwordHash = await hashPassword(password);
    const now = new Date();
    const passwordChangedAt = nextPasswordChangedAt(reset.user.passwordChangedAt, now);

    await this.prisma.$transaction(async (tx) => {
      // Conditional: of two parallel requests only one gets through.
      const used = await tx.passwordReset.updateMany({
        where: { id: reset.id, usedAt: null },
        data: { usedAt: now },
      });
      if (used.count === 0) throw resetUsed();
      await tx.passwordReset.updateMany({
        where: { userId: reset.userId, usedAt: null },
        data: { usedAt: now },
      });
      const updated = await tx.user.updateMany({
        where: { id: reset.userId, status: "active" },
        data: { passwordHash, passwordChangedAt },
      });
      if (updated.count === 0) throw resetInvalid();
    });
    await this.status.userChanged(reset.userId);
    await this.devices.revokeAll(reset.userId, "password-reset");
    this.logger.log({ userId: reset.userId }, "Password reset");
    await this.email.send("password-changed", reset.user.email, { name: reset.user.name });
  }

  /**
   * Changes the password in the app: needs the current password, signs out every other device
   * and returns new tokens for this one (FR-AUTH-08).
   */
  async change(
    userId: string,
    deviceId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<AuthTokens> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== "active") {
      throw new AppException(
        "DEVICE_SIGNED_OUT",
        "This device was signed out. Sign in again.",
        HttpStatus.UNAUTHORIZED,
      );
    }
    if (!(await verifyPassword(user.passwordHash ?? undefined, currentPassword))) {
      throw new AppException(
        "CURRENT_PASSWORD_INCORRECT",
        "The current password is not correct.",
        HttpStatus.BAD_REQUEST,
      );
    }
    assertPasswordAllowed(newPassword);
    const passwordHash = await hashPassword(newPassword);
    const passwordChangedAt = nextPasswordChangedAt(user.passwordChangedAt);

    // Conditional: a parallel change with the same current password loses.
    const updated = await this.prisma.user.updateMany({
      where: { id: userId, passwordHash: user.passwordHash },
      data: { passwordHash, passwordChangedAt },
    });
    if (updated.count === 0) {
      throw new AppException(
        "CURRENT_PASSWORD_INCORRECT",
        "The password was changed meanwhile.",
        HttpStatus.BAD_REQUEST,
      );
    }
    await this.status.userChanged(userId);
    await this.devices.revokeAll(userId, "password-changed", deviceId);
    const tokens = await this.auth.renewSession(userId, passwordChangedAt, deviceId);
    this.logger.log({ userId, deviceId }, "Password changed");
    await this.email.send("password-changed", user.email, { name: user.name });
    return tokens;
  }

  private async validReset(token: string): Promise<PasswordReset & { user: User }> {
    if (!TOKEN_FORMAT.test(token)) throw resetInvalid();
    const reset = await this.prisma.passwordReset.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (!reset || reset.user.status !== "active") throw resetInvalid();
    if (reset.usedAt) throw resetUsed();
    if (reset.expiresAt <= new Date()) {
      throw new AppException("RESET_LINK_EXPIRED", "This reset link has expired.", HttpStatus.GONE);
    }
    return reset;
  }
}

function resetInvalid(): AppException {
  return new AppException(
    "RESET_LINK_INVALID",
    "This reset link is not valid.",
    HttpStatus.NOT_FOUND,
  );
}

function resetUsed(): AppException {
  return new AppException("RESET_LINK_USED", "This reset link was already used.", HttpStatus.GONE);
}
