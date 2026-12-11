import { HttpStatus, Injectable } from "@nestjs/common";
import QRCode from "qrcode";

import { AppException } from "../common/errors.js";
import { open, seal } from "../common/secret-box.js";
import { AppConfig } from "../config/config.js";
import { PrismaService } from "../database/prisma.service.js";
import type { AdminSessionInfo, AdminSignInStep, AdminTotpEnrolment } from "./admin-auth.dto.js";
import { hashToken, newSessionToken } from "./cookies.js";
import { verifyPassword } from "./passwords.js";
import { formatSecret, generateTotpSecret, totpUri, verifyTotp } from "./totp.js";

/** A signed-in session after the password step (TOTP step not done yet). */
const PENDING_TTL_MS = 10 * 60 * 1000;
/** Idle timeout of a verified session (TS §6.4). */
export const IDLE_TIMEOUT_MS = 12 * 60 * 60 * 1000;
/** `last_seen_at` and the idle expiry are written at most this often per session. */
const TOUCH_INTERVAL_MS = 60 * 1000;
/** Wrong codes per session before the session ends and the password is asked again. */
export const MAX_TOTP_FAILURES = 5;

export interface AdminSessionContext {
  sessionId: string;
  verified: boolean;
  admin: { id: string; email: string; name: string; totpEnabled: boolean };
}

const INVALID_CREDENTIALS = () =>
  new AppException(
    "INVALID_CREDENTIALS",
    "Email or password is not correct.",
    HttpStatus.UNAUTHORIZED,
  );

/** Admin sign-in: password, then TOTP (with enrolment on the first sign-in), TS §6.4. */
@Injectable()
export class AdminAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  /** Password step. Returns a token for a pending session; one generic error for every failure. */
  async signIn(
    email: string,
    password: string,
  ): Promise<{ token: string; info: AdminSessionInfo }> {
    const admin = await this.prisma.admin.findUnique({ where: { email } });
    const ok = await verifyPassword(admin?.passwordHash, password);
    if (!admin || !ok || admin.status !== "active") throw INVALID_CREDENTIALS();

    const token = newSessionToken();
    const now = new Date();
    await this.prisma.adminSession.create({
      data: {
        adminId: admin.id,
        tokenHash: hashToken(token),
        lastSeenAt: now,
        expiresAt: new Date(now.getTime() + PENDING_TTL_MS),
      },
    });
    const context = toContext(admin, false, "");
    return { token, info: sessionInfo(context) };
  }

  /** Finds the session of a cookie token; extends a verified session's idle timeout. */
  async resolve(token: string): Promise<AdminSessionContext | undefined> {
    const session = await this.prisma.adminSession.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { admin: true },
    });
    const now = Date.now();
    if (!session || session.expiresAt.getTime() <= now || session.admin.status !== "active") {
      return undefined;
    }
    if (session.verifiedAt && now - session.lastSeenAt.getTime() >= TOUCH_INTERVAL_MS) {
      await this.prisma.adminSession.update({
        where: { id: session.id },
        data: { lastSeenAt: new Date(now), expiresAt: new Date(now + IDLE_TIMEOUT_MS) },
      });
    }
    return toContext(session.admin, session.verifiedAt !== null, session.id);
  }

  /** Creates (or shows again) the secret for an admin who has not enrolled yet. */
  async startEnrolment(context: AdminSessionContext): Promise<AdminTotpEnrolment> {
    if (context.admin.totpEnabled) throw totpAlreadyEnabled();
    const admin = await this.prisma.admin.findUniqueOrThrow({ where: { id: context.admin.id } });

    let secret: string;
    if (admin.totpSecretEnc) {
      secret = open(admin.totpSecretEnc, this.config.adminTotpEncKey);
    } else {
      secret = generateTotpSecret();
      await this.prisma.admin.update({
        where: { id: admin.id },
        data: { totpSecretEnc: seal(secret, this.config.adminTotpEncKey) },
      });
    }
    const otpauthUri = totpUri(secret, admin.email);
    const qrCode = await QRCode.toDataURL(otpauthUri, { margin: 0, width: 268 });
    return { secret: formatSecret(secret), otpauthUri, qrCode };
  }

  /** Confirms enrolment with a first code; the session is then signed in. */
  async confirmEnrolment(context: AdminSessionContext, code: string): Promise<VerifiedSession> {
    if (context.admin.totpEnabled) throw totpAlreadyEnabled();
    const admin = await this.prisma.admin.findUniqueOrThrow({ where: { id: context.admin.id } });
    if (!admin.totpSecretEnc) {
      throw new AppException(
        "TOTP_ENROLMENT_NOT_STARTED",
        "Start two-factor setup first.",
        HttpStatus.CONFLICT,
      );
    }
    const step = await this.checkCode(context, admin.totpSecretEnc, code);
    const updated = await this.prisma.admin.updateMany({
      where: { id: admin.id, totpEnabledAt: null },
      data: { totpEnabledAt: new Date(), totpLastUsedStep: step },
    });
    if (updated.count !== 1) throw totpAlreadyEnabled();
    return this.verifySession(context);
  }

  /** TOTP step of an admin who has enrolled. */
  async verifyCode(context: AdminSessionContext, code: string): Promise<VerifiedSession> {
    const admin = await this.prisma.admin.findUniqueOrThrow({ where: { id: context.admin.id } });
    if (!admin.totpEnabledAt || !admin.totpSecretEnc) {
      throw new AppException(
        "TOTP_NOT_ENROLLED",
        "Two-factor setup is required first.",
        HttpStatus.CONFLICT,
      );
    }
    const step = await this.checkCode(context, admin.totpSecretEnc, code);
    // Accept each time step once: a code seen by someone else cannot be used again.
    const accepted = await this.prisma.admin.updateMany({
      where: {
        id: admin.id,
        OR: [{ totpLastUsedStep: null }, { totpLastUsedStep: { lt: step } }],
      },
      data: { totpLastUsedStep: step },
    });
    if (accepted.count !== 1) await this.refuseCode(context);
    return this.verifySession(context);
  }

  async signOut(token: string): Promise<void> {
    await this.prisma.adminSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  private async checkCode(context: AdminSessionContext, sealed: string, code: string) {
    const step = verifyTotp(open(sealed, this.config.adminTotpEncKey), code, Date.now());
    if (step === undefined) return this.refuseCode(context);
    return step;
  }

  /** Counts a wrong code; too many end the session. Always throws. */
  private async refuseCode(context: AdminSessionContext): Promise<never> {
    const session = await this.prisma.adminSession.update({
      where: { id: context.sessionId },
      data: { totpFailures: { increment: 1 } },
    });
    if (session.totpFailures >= MAX_TOTP_FAILURES) {
      await this.prisma.adminSession.delete({ where: { id: context.sessionId } });
      throw new AppException(
        "TOTP_ATTEMPTS_EXCEEDED",
        "Too many wrong codes. Sign in again.",
        HttpStatus.UNAUTHORIZED,
      );
    }
    throw new AppException(
      "INVALID_TOTP_CODE",
      "The code is not correct.",
      HttpStatus.BAD_REQUEST,
      { attemptsLeft: MAX_TOTP_FAILURES - session.totpFailures },
    );
  }

  /** Marks the session verified under a new token (no session fixation across the steps). */
  private async verifySession(context: AdminSessionContext): Promise<VerifiedSession> {
    const token = newSessionToken();
    const now = new Date();
    await this.prisma.adminSession.update({
      where: { id: context.sessionId },
      data: {
        tokenHash: hashToken(token),
        verifiedAt: now,
        totpFailures: 0,
        lastSeenAt: now,
        expiresAt: new Date(now.getTime() + IDLE_TIMEOUT_MS),
      },
    });
    const verified = { ...context, verified: true, admin: { ...context.admin, totpEnabled: true } };
    return { token, info: sessionInfo(verified) };
  }
}

export interface VerifiedSession {
  token: string;
  info: AdminSessionInfo;
}

function toContext(
  admin: { id: string; email: string; name: string; totpEnabledAt: Date | null },
  verified: boolean,
  sessionId: string,
): AdminSessionContext {
  return {
    sessionId,
    verified,
    admin: {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      totpEnabled: admin.totpEnabledAt !== null,
    },
  };
}

export function sessionInfo(context: AdminSessionContext): AdminSessionInfo {
  const step: AdminSignInStep = context.verified
    ? "done"
    : context.admin.totpEnabled
      ? "totp"
      : "enrol";
  const { id, email, name } = context.admin;
  return { step, admin: { id, email, name } };
}

function totpAlreadyEnabled(): AppException {
  return new AppException(
    "TOTP_ALREADY_ENABLED",
    "Two-factor authentication is already set up.",
    HttpStatus.CONFLICT,
  );
}
