import { HttpStatus, Injectable, Logger } from "@nestjs/common";

import { AuthStatusCache } from "../app-auth/auth-status.cache.js";
import { AppException } from "../common/errors.js";
import { hashPassword, MIN_PASSWORD_LENGTH, passwordProblem } from "../common/passwords.js";
import { hashToken } from "../common/tokens.js";
import { PrismaService } from "../database/prisma.service.js";
import type { Invitation, User } from "../generated/prisma/client.js";
import type { InvitationInfo } from "./users.dto.js";

/** Tokens are 32 random bytes in base64url (see `newToken`). */
const TOKEN_FORMAT = /^[\w-]{43}$/;

/**
 * The public set-password page of an invitation (TS §6.1, FR-AUTH-01). Every invitation is
 * single use, valid 7 days, and only while it is the newest one of its user.
 */
@Injectable()
export class InvitationsService {
  private readonly logger = new Logger(InvitationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly status: AuthStatusCache,
  ) {}

  async info(token: string): Promise<InvitationInfo> {
    const { user, expiresAt } = await this.validInvitation(token);
    return { name: user.name, email: user.email, expiresAt: expiresAt.toISOString() };
  }

  /** Sets the password, activates the user and uses up the invitation. */
  async accept(token: string, password: string): Promise<void> {
    const invitation = await this.validInvitation(token);
    const problem = passwordProblem(password);
    if (problem === "PASSWORD_TOO_SHORT") {
      throw new AppException(
        problem,
        `The password must have at least ${MIN_PASSWORD_LENGTH} characters.`,
        HttpStatus.BAD_REQUEST,
        { minLength: MIN_PASSWORD_LENGTH },
      );
    }
    if (problem === "PASSWORD_TOO_COMMON") {
      throw new AppException(problem, "This password is too common.", HttpStatus.BAD_REQUEST);
    }
    const passwordHash = await hashPassword(password);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      // Conditional updates: of two parallel requests only one gets through.
      const used = await tx.invitation.updateMany({
        where: { id: invitation.id, usedAt: null },
        data: { usedAt: now },
      });
      if (used.count === 0) throw invitationUsed();
      const activated = await tx.user.updateMany({
        where: { id: invitation.userId, status: "invited" },
        data: { passwordHash, status: "active", passwordChangedAt: now },
      });
      if (activated.count === 0) throw invitationInvalid();
    });
    await this.status.userChanged(invitation.userId);
    this.logger.log({ userId: invitation.userId }, "Invitation accepted");
  }

  private async validInvitation(token: string): Promise<Invitation & { user: User }> {
    if (!TOKEN_FORMAT.test(token)) throw invitationInvalid();
    const invitation = await this.prisma.invitation.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (!invitation || invitation.user.status === "blocked") throw invitationInvalid();
    if (invitation.usedAt || invitation.user.status === "active") throw invitationUsed();

    const newest = await this.prisma.invitation.findFirst({
      where: { userId: invitation.userId },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (newest?.id !== invitation.id) {
      throw new AppException(
        "INVITATION_REPLACED",
        "A newer invitation was sent; this link no longer works.",
        HttpStatus.GONE,
      );
    }
    if (invitation.expiresAt <= new Date()) {
      throw new AppException(
        "INVITATION_EXPIRED",
        "This invitation link has expired.",
        HttpStatus.GONE,
      );
    }
    return invitation;
  }
}

function invitationInvalid(): AppException {
  return new AppException(
    "INVITATION_INVALID",
    "This invitation link is not valid.",
    HttpStatus.NOT_FOUND,
  );
}

function invitationUsed(): AppException {
  return new AppException(
    "INVITATION_USED",
    "This invitation link was already used.",
    HttpStatus.GONE,
  );
}
