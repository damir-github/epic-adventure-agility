import { HttpStatus, Injectable, Logger } from "@nestjs/common";

import { AppException } from "../common/errors.js";
import { newToken, hashToken } from "../common/tokens.js";
import { AppConfig } from "../config/config.js";
import { PrismaService } from "../database/prisma.service.js";
import { EmailService } from "../email/email.service.js";
import { maskEmail } from "../email/mask-email.js";
import { type Invitation, Prisma, type User } from "../generated/prisma/client.js";
import type { ListUsersQuery, UserInvitation, UserList, UserSummary } from "./users.dto.js";

/** Invitation links are valid for 7 days (FR-AUTH-01). */
export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DEFAULT_PAGE_SIZE = 50;

type UserWithInvitation = User & { invitations: Invitation[] };

/** Only the newest invitation matters: it is the only one that can still be used. */
const NEWEST_INVITATION = { invitations: { orderBy: { createdAt: "desc" }, take: 1 } } as const;

/** Admin side of app users: list, create with invitation, resend (TS §5.3, §6.1). */
@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly config: AppConfig,
  ) {}

  async list(query: ListUsersQuery): Promise<UserList> {
    const where = usersWhere(query, new Date());
    const take = query.limit ?? DEFAULT_PAGE_SIZE;
    const [rows, matchCount, totalCount] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: take + 1,
        ...(query.cursor && { cursor: { id: query.cursor }, skip: 1 }),
        include: NEWEST_INVITATION,
      }),
      this.prisma.user.count({ where }),
      this.prisma.user.count(),
    ]);
    const items = rows.slice(0, take).map(toSummary);
    return {
      items,
      nextCursor: rows.length > take ? (items.at(-1)?.id ?? null) : null,
      matchCount,
      totalCount,
    };
  }

  async get(id: string): Promise<UserSummary> {
    const user = await this.prisma.user.findUnique({ where: { id }, include: NEWEST_INVITATION });
    if (!user) throw userNotFound();
    return toSummary(user);
  }

  /** Creates an invited user and emails the invitation (FR-ADM-USER-02). */
  async create(name: string, email: string): Promise<UserSummary> {
    const token = newToken();
    let user: UserWithInvitation;
    try {
      user = await this.prisma.user.create({
        data: { name, email, invitations: { create: invitationData(token) } },
        include: { invitations: true },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppException(
          "EMAIL_ALREADY_USED",
          "A user with this email already exists.",
          HttpStatus.CONFLICT,
        );
      }
      throw error;
    }
    this.logger.log({ userId: user.id, email: maskEmail(user.email) }, "User created");
    await this.email.send("invitation", user.email, { name: user.name, link: this.link(token) });
    return toSummary(user);
  }

  /** Sends a new invitation; older links of the user stop working (FR-ADM-USER-02). */
  async resendInvitation(id: string): Promise<UserSummary> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw userNotFound();
    if (user.status !== "invited") {
      throw new AppException(
        "USER_NOT_INVITED",
        "The user has already set a password.",
        HttpStatus.CONFLICT,
      );
    }
    const token = newToken();
    const invitation = await this.prisma.invitation.create({
      data: { userId: user.id, ...invitationData(token) },
    });
    this.logger.log({ userId: user.id, email: maskEmail(user.email) }, "Invitation resent");
    await this.email.send("invitation-resent", user.email, {
      name: user.name,
      link: this.link(token),
    });
    return toSummary({ ...user, invitations: [invitation] });
  }

  private link(token: string): string {
    return `${this.config.accountUrl}/invite/${token}`;
  }
}

function invitationData(token: string) {
  const now = Date.now();
  return {
    tokenHash: hashToken(token),
    createdAt: new Date(now),
    expiresAt: new Date(now + INVITATION_TTL_MS),
  };
}

function usersWhere(query: ListUsersQuery, now: Date): Prisma.UserWhereInput {
  const where: Prisma.UserWhereInput = {};
  if (query.q) {
    where.OR = [
      { name: { contains: query.q, mode: "insensitive" } },
      { email: { contains: query.q, mode: "insensitive" } },
    ];
  }
  // A newer invitation always expires later, so "some valid invitation" means the newest is valid.
  const valid = { expiresAt: { gt: now } };
  switch (query.status) {
    case "invited":
      where.status = "invited";
      where.invitations = { some: valid };
      break;
    case "invitation_expired":
      where.status = "invited";
      where.invitations = { none: valid };
      break;
    case "active":
    case "blocked":
      where.status = query.status;
      break;
    case undefined:
      break;
  }
  return where;
}

function toSummary(user: UserWithInvitation): UserSummary {
  const newest = user.invitations.reduce<Invitation | undefined>(
    (latest, invitation) =>
      !latest || invitation.createdAt > latest.createdAt ? invitation : latest,
    undefined,
  );
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    status: user.status,
    invitation: newest ? toInvitation(newest) : null,
    lastTrainedAt: user.lastTrainedAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}

function toInvitation(invitation: Invitation): UserInvitation {
  return {
    sentAt: invitation.createdAt.toISOString(),
    expiresAt: invitation.expiresAt.toISOString(),
    acceptedAt: invitation.usedAt?.toISOString() ?? null,
  };
}

function userNotFound(): AppException {
  return new AppException("USER_NOT_FOUND", "No user with this ID.", HttpStatus.NOT_FOUND);
}
