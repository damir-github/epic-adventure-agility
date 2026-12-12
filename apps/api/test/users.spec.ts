import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import type { INestApplication, INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import request from "supertest";
import type { App } from "supertest/types.js";

import { totpCodeAt } from "../src/admin-auth/totp.js";
import { createApp } from "../src/app.js";
import type { ErrorBody } from "../src/common/errors.js";
import { hashPassword } from "../src/common/passwords.js";
import { hashToken } from "../src/common/tokens.js";
import { PrismaService } from "../src/database/prisma.service.js";
import type { InvitationInfo, UserList, UserSummary } from "../src/users/users.dto.js";
import { WorkerModule } from "../src/worker.module.js";
import { Browser } from "./browser.js";
import { waitForMail } from "./mailpit.js";
import { testConfig } from "./test-config.js";

const ADMIN_PASSWORD = "correct horse battery";
const USER_PASSWORD = "agility weave poles 12";
const INVITED_SUBJECT = "You're invited to Epic Adventure Agility";
const RESENT_SUBJECT = "Your new Epic Adventure Agility invitation";

function errorCode(res: request.Response): string {
  return (res.body as ErrorBody).error.code;
}

// Needs the local stack (`pnpm stack:up`): PostgreSQL, Redis and Mailpit; migrations applied.
describe("Users and invitations (integration)", () => {
  const config = testConfig();
  let app: INestApplication;
  let worker: INestApplicationContext;
  let prisma: PrismaService;
  let admin: Browser;
  const http = (): App => app.getHttpServer() as App;
  /** Unique per run, so searches only see this run's users. */
  const marker = `t${randomUUID().slice(0, 8)}`;
  const adminEmail = `admin-${randomUUID()}@test.example`;

  function newEmail(): string {
    return `${marker}-${randomUUID().slice(0, 8)}@test.example`;
  }

  async function createUser(name = `Eva ${marker}`): Promise<{ user: UserSummary; token: string }> {
    const email = newEmail();
    const res = await admin.post("/v1/admin/users", { name, email }).expect(201);
    return { user: res.body as UserSummary, token: await invitationToken(email, INVITED_SUBJECT) };
  }

  /** The token from the newest invitation email to `email`. */
  async function invitationToken(email: string, subject: string): Promise<string> {
    const mail = await waitForMail(email, subject);
    const match = new RegExp(`${config.accountUrl}/invite/([\\w-]+)`).exec(mail.Text);
    expect(match).not.toBeNull();
    return match![1]!;
  }

  beforeAll(async () => {
    app = await createApp(config);
    await app.init();
    worker = await NestFactory.createApplicationContext(WorkerModule.forRoot(config), {
      logger: false,
    });
    await worker.init();
    prisma = app.get(PrismaService);

    await prisma.admin.create({
      data: {
        email: adminEmail,
        name: "Test Admin",
        passwordHash: await hashPassword(ADMIN_PASSWORD),
      },
    });
    admin = new Browser(http);
    await admin
      .post("/v1/admin/auth/login", { email: adminEmail, password: ADMIN_PASSWORD }, false)
      .expect(200);
    const enrolment = await admin.post("/v1/admin/auth/totp/enrolment").expect(200);
    const secret = (enrolment.body as { secret: string }).secret.replaceAll(" ", "");
    await admin
      .post("/v1/admin/auth/totp/enrolment/confirm", { code: totpCodeAt(secret, Date.now()) })
      .expect(200);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: `${marker}-` } } });
    await prisma.admin.deleteMany({ where: { email: adminEmail } });
    await worker.close();
    await app.close();
  });

  describe("admin users endpoints", () => {
    it("need a signed-in admin", async () => {
      const res = await request(http()).get("/v1/admin/users").expect(401);
      expect(errorCode(res)).toBe("ADMIN_SESSION_REQUIRED");
    });

    it("create an invited user and email a 7-day link whose token is stored only as a hash", async () => {
      const email = newEmail();
      const res = await admin
        .post("/v1/admin/users", { name: `  Eva ${marker}  `, email })
        .expect(201);
      const user = res.body as UserSummary;
      expect(user).toMatchObject({ name: `Eva ${marker}`, email, status: "invited" });
      const expiresIn =
        Date.parse(user.invitation!.expiresAt) - Date.parse(user.invitation!.sentAt);
      expect(expiresIn).toBe(7 * 24 * 60 * 60 * 1000);
      expect(user.invitation!.acceptedAt).toBeNull();

      const token = await invitationToken(email, INVITED_SUBJECT);
      const rows = await prisma.invitation.findMany({ where: { userId: user.id } });
      expect(rows).toHaveLength(1);
      expect(rows[0]!.tokenHash).toBe(hashToken(token));
      expect(rows[0]!.tokenHash).not.toContain(token);
      const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(stored.passwordHash).toBeNull();
    });

    it("refuse an email that exists in any case with 409", async () => {
      const { user } = await createUser();
      const res = await admin
        .post("/v1/admin/users", { name: "Other", email: user.email.toUpperCase() })
        .expect(409);
      expect(errorCode(res)).toBe("EMAIL_ALREADY_USED");
    });

    it("validate the name and email", async () => {
      await admin.post("/v1/admin/users", { name: "  ", email: newEmail() }).expect(400);
      await admin.post("/v1/admin/users", { name: "Eva", email: "not-an-email" }).expect(400);
    });

    it("list users with search, status filter and pages", async () => {
      const { user: first } = await createUser(`Ana ${marker}`);
      const { user: second } = await createUser(`Ben ${marker}`);
      await prisma.invitation.updateMany({
        where: { userId: first.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      const search = (await admin.get(`/v1/admin/users?q=BEN%20${marker}`).expect(200))
        .body as UserList;
      expect(search.items.map((u) => u.id)).toEqual([second.id]);
      expect(search.matchCount).toBe(1);
      expect(search.totalCount).toBeGreaterThanOrEqual(2);

      const expired = (
        await admin.get(`/v1/admin/users?q=${marker}&status=invitation_expired`).expect(200)
      ).body as UserList;
      expect(expired.items.map((u) => u.id)).toEqual([first.id]);
      const invited = (await admin.get(`/v1/admin/users?q=${marker}&status=invited`).expect(200))
        .body as UserList;
      expect(invited.items.map((u) => u.id)).toContain(second.id);
      expect(invited.items.map((u) => u.id)).not.toContain(first.id);

      const page1 = (await admin.get(`/v1/admin/users?q=${marker}&limit=1`).expect(200))
        .body as UserList;
      expect(page1.items).toHaveLength(1);
      expect(page1.nextCursor).toBe(page1.items[0]!.id);
      const page2 = (
        await admin
          .get(`/v1/admin/users?q=${marker}&limit=1&cursor=${page1.nextCursor}`)
          .expect(200)
      ).body as UserList;
      expect(page2.items[0]!.id).not.toBe(page1.items[0]!.id);
    });

    it("return one user, or 404", async () => {
      const { user } = await createUser();
      const res = await admin.get(`/v1/admin/users/${user.id}`).expect(200);
      expect((res.body as UserSummary).email).toBe(user.email);
      const missing = await admin.get(`/v1/admin/users/${randomUUID()}`).expect(404);
      expect(errorCode(missing)).toBe("USER_NOT_FOUND");
    });
  });

  describe("invitation links", () => {
    it("show the name and email of a valid invitation", async () => {
      const { user, token } = await createUser();
      const res = await request(http()).get(`/v1/auth/invitations/${token}`).expect(200);
      expect(res.body as InvitationInfo).toEqual({
        name: user.name,
        email: user.email,
        expiresAt: user.invitation!.expiresAt,
      });
    });

    it("answer unknown and malformed tokens with INVITATION_INVALID", async () => {
      for (const token of [newTokenLike(), "short"]) {
        const res = await request(http()).get(`/v1/auth/invitations/${token}`).expect(404);
        expect(errorCode(res)).toBe("INVITATION_INVALID");
      }
    });

    it("answer an invitation older than 7 days with INVITATION_EXPIRED", async () => {
      const { user, token } = await createUser();
      await prisma.invitation.updateMany({
        where: { userId: user.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      const res = await request(http()).get(`/v1/auth/invitations/${token}`).expect(410);
      expect(errorCode(res)).toBe("INVITATION_EXPIRED");
    });

    it("stop working when a new invitation is sent", async () => {
      const { user, token: oldToken } = await createUser();
      const res = await admin.post(`/v1/admin/users/${user.id}/invitation`).expect(201);
      expect((res.body as UserSummary).invitation!.sentAt).not.toBe(user.invitation!.sentAt);
      const newToken = await invitationToken(user.email, RESENT_SUBJECT);

      const old = await request(http()).get(`/v1/auth/invitations/${oldToken}`).expect(410);
      expect(errorCode(old)).toBe("INVITATION_REPLACED");
      await request(http()).get(`/v1/auth/invitations/${newToken}`).expect(200);
    });

    it("refuse short and common passwords", async () => {
      const { token } = await createUser();
      const accept = (password: string) =>
        request(http()).post(`/v1/auth/invitations/${token}/accept`).send({ password });

      const short = await accept("short").expect(400);
      expect(errorCode(short)).toBe("PASSWORD_TOO_SHORT");
      const common = await accept("Password123").expect(400);
      expect(errorCode(common)).toBe("PASSWORD_TOO_COMMON");
    });

    it("set the password once: argon2id hash, user active, invitation used", async () => {
      const { user, token } = await createUser();
      await request(http())
        .post(`/v1/auth/invitations/${token}/accept`)
        .send({ password: USER_PASSWORD })
        .expect(204);

      const stored = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        include: { invitations: true },
      });
      expect(stored.status).toBe("active");
      expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
      expect(stored.passwordChangedAt).not.toBeNull();
      expect(stored.invitations[0]!.usedAt).not.toBeNull();

      const again = await request(http())
        .post(`/v1/auth/invitations/${token}/accept`)
        .send({ password: USER_PASSWORD })
        .expect(410);
      expect(errorCode(again)).toBe("INVITATION_USED");
      const resend = await admin.post(`/v1/admin/users/${user.id}/invitation`).expect(409);
      expect(errorCode(resend)).toBe("USER_NOT_INVITED");
      const listed = await admin.get(`/v1/admin/users/${user.id}`).expect(200);
      expect((listed.body as UserSummary).invitation!.acceptedAt).not.toBeNull();
    });

    it("accept only one of two parallel requests", async () => {
      const { token } = await createUser();
      const results = await Promise.all(
        [1, 2].map(() =>
          request(http())
            .post(`/v1/auth/invitations/${token}/accept`)
            .send({ password: USER_PASSWORD }),
        ),
      );
      expect(results.map((res) => res.status).sort()).toEqual([204, 410]);
    });
  });
});

function newTokenLike(): string {
  return Buffer.from(randomUUID() + randomUUID())
    .toString("base64url")
    .slice(0, 43);
}
