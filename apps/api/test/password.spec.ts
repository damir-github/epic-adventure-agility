import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import type { INestApplication, INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { decodeJwt } from "jose";
import request from "supertest";
import type { App } from "supertest/types.js";

import { totpCodeAt } from "../src/admin-auth/totp.js";
import type { AuthTokens, PasswordResetInfo } from "../src/app-auth/app-auth.dto.js";
import { createApp } from "../src/app.js";
import type { ErrorBody } from "../src/common/errors.js";
import { hashPassword } from "../src/common/passwords.js";
import { hashToken } from "../src/common/tokens.js";
import { PrismaService } from "../src/database/prisma.service.js";
import type { UserStatus } from "../src/generated/prisma/client.js";
import type { UserSummary } from "../src/users/users.dto.js";
import { WorkerModule } from "../src/worker.module.js";
import { Browser } from "./browser.js";
import { waitForMail } from "./mailpit.js";
import { acceptCurrentTerms } from "./terms.js";
import { testConfig } from "./test-config.js";

const ADMIN_PASSWORD = "correct horse battery";
const PASSWORD = "agility weave poles 12";
const NEW_PASSWORD = "tunnel and tire jump 7";
const RESET_SUBJECT = "Reset your Epic Adventure Agility password";
const CHANGED_SUBJECT = "Your Epic Adventure Agility password was changed";
const EMAIL_CHANGED_SUBJECT =
  "The email address of your Epic Adventure Agility account was changed";

function errorCode(res: request.Response): string {
  return (res.body as ErrorBody).error.code;
}

// Needs the local stack (`pnpm stack:up`): PostgreSQL, Redis and Mailpit; migrations applied.
describe("Password reset, password change, email change (integration)", () => {
  const config = testConfig();
  let app: INestApplication;
  let worker: INestApplicationContext;
  let prisma: PrismaService;
  let admin: Browser;
  const http = (): App => app.getHttpServer() as App;
  const marker = `t${randomUUID().slice(0, 8)}`;
  const adminEmail = `admin-${randomUUID()}@test.example`;
  let passwordHash: string;

  function newEmail(): string {
    return `${marker}-${randomUUID().slice(0, 8)}@test.example`;
  }

  async function createUser(status: UserStatus = "active"): Promise<{ id: string; email: string }> {
    const email = newEmail();
    const user = await prisma.user.create({
      data: {
        email,
        name: "Ana Handler",
        status,
        passwordHash: status === "invited" ? null : passwordHash,
        passwordChangedAt: status === "invited" ? null : new Date(),
      },
    });
    // Password change is behind the terms gate.
    await acceptCurrentTerms(prisma, user.id);
    return { id: user.id, email };
  }

  function login(email: string, password = PASSWORD) {
    const device = {
      installId: randomUUID(),
      platform: "ios",
      model: "iPhone 15",
      osVersion: "18.1",
      appVersion: "1.2.0",
    };
    return request(http()).post("/v1/auth/login").send({ email, password, device });
  }

  async function signIn(email: string, password = PASSWORD): Promise<AuthTokens> {
    return (await login(email, password).expect(200)).body as AuthTokens;
  }

  function devices(tokens: AuthTokens) {
    return request(http()).get("/v1/devices").set("Authorization", `Bearer ${tokens.accessToken}`);
  }

  function refresh(tokens: AuthTokens) {
    return request(http()).post("/v1/auth/refresh").send({ refreshToken: tokens.refreshToken });
  }

  function forgot(email: string) {
    return request(http()).post("/v1/auth/password/forgot").send({ email });
  }

  /** Asks for a reset and returns the token from the email. */
  async function resetToken(email: string): Promise<string> {
    await forgot(email).expect(202);
    const mail = await waitForMail(email, RESET_SUBJECT);
    const match = new RegExp(`${config.accountUrl}/reset/([\\w-]+)`).exec(mail.Text);
    expect(match).not.toBeNull();
    return match![1]!;
  }

  function reset(token: string, password = NEW_PASSWORD) {
    return request(http()).post("/v1/auth/password/reset").send({ token, password });
  }

  function change(tokens: AuthTokens, currentPassword: string, newPassword: string) {
    return request(http())
      .post("/v1/auth/password/change")
      .set("Authorization", `Bearer ${tokens.accessToken}`)
      .send({ currentPassword, newPassword });
  }

  beforeAll(async () => {
    app = await createApp(config);
    await app.init();
    worker = await NestFactory.createApplicationContext(WorkerModule.forRoot(config), {
      logger: false,
    });
    await worker.init();
    prisma = app.get(PrismaService);
    passwordHash = await hashPassword(PASSWORD);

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

  describe("POST /auth/password/forgot", () => {
    it("always answers 202; only an active user gets a link", async () => {
      const invited = await createUser("invited");
      const blocked = await createUser("blocked");
      await forgot(`${marker}-nobody@test.example`).expect(202);
      await forgot(invited.email).expect(202);
      await forgot(blocked.email).expect(202);
      expect(
        await prisma.passwordReset.count({ where: { userId: { in: [invited.id, blocked.id] } } }),
      ).toBe(0);
      await forgot("not-an-email").expect(400);
    });

    it("emails a link valid 1 hour whose token is stored only as a hash", async () => {
      const user = await createUser();
      const token = await resetToken(user.email);
      const row = await prisma.passwordReset.findUniqueOrThrow({
        where: { tokenHash: hashToken(token) },
      });
      expect(row.userId).toBe(user.id);
      expect(row.expiresAt.getTime() - row.createdAt.getTime()).toBe(60 * 60 * 1000);

      const res = await request(http()).get(`/v1/auth/password/reset/${token}`).expect(200);
      expect(res.body as PasswordResetInfo).toEqual({
        email: user.email,
        expiresAt: row.expiresAt.toISOString(),
      });
    });
  });

  describe("POST /auth/password/reset", () => {
    it("sets the password, can be used once and signs the user out on all devices", async () => {
      const user = await createUser();
      const phone = await signIn(user.email);
      const tablet = await signIn(user.email);
      const token = await resetToken(user.email);
      const other = await resetToken(user.email);

      await reset(token).expect(204);

      for (const tokens of [phone, tablet]) {
        expect(errorCode(await devices(tokens).expect(401))).toBe("DEVICE_SIGNED_OUT");
        await refresh(tokens).expect(401);
      }
      expect(await prisma.device.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
      expect(errorCode(await login(user.email, PASSWORD).expect(401))).toBe("INVALID_CREDENTIALS");
      await signIn(user.email, NEW_PASSWORD);
      await waitForMail(user.email, CHANGED_SUBJECT);

      // Used once; the user's other open link stops working too.
      expect(errorCode(await reset(token, "another fine password").expect(410))).toBe(
        "RESET_LINK_USED",
      );
      const used = await request(http()).get(`/v1/auth/password/reset/${other}`).expect(410);
      expect(errorCode(used)).toBe("RESET_LINK_USED");
    });

    it("explains an expired or unknown link and refuses a weak password", async () => {
      const user = await createUser();
      const token = await resetToken(user.email);

      expect(errorCode(await reset(token, "short").expect(400))).toBe("PASSWORD_TOO_SHORT");
      expect(errorCode(await reset(token, "qwertyuiop").expect(400))).toBe("PASSWORD_TOO_COMMON");
      // A refused password does not use up the link.
      await request(http()).get(`/v1/auth/password/reset/${token}`).expect(200);

      await prisma.passwordReset.updateMany({
        where: { tokenHash: hashToken(token) },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      expect(errorCode(await reset(token).expect(410))).toBe("RESET_LINK_EXPIRED");
      const unknown = await request(http())
        .get(`/v1/auth/password/reset/${"c".repeat(43)}`)
        .expect(404);
      expect(errorCode(unknown)).toBe("RESET_LINK_INVALID");
      await request(http()).get("/v1/auth/password/reset/short").expect(404);
    });
  });

  describe("POST /auth/password/change", () => {
    it("needs the current password, signs out other devices and renews this one's tokens", async () => {
      const user = await createUser();
      const phone = await signIn(user.email);
      const tablet = await signIn(user.email);

      const wrong = await change(phone, "not my password", NEW_PASSWORD).expect(400);
      expect(errorCode(wrong)).toBe("CURRENT_PASSWORD_INCORRECT");
      expect(errorCode(await change(phone, PASSWORD, "short").expect(400))).toBe(
        "PASSWORD_TOO_SHORT",
      );

      const res = await change(phone, PASSWORD, NEW_PASSWORD).expect(200);
      const renewed = res.body as AuthTokens;
      expect(renewed.deviceId).toBe(phone.deviceId);
      const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(decodeJwt(renewed.accessToken).pwd).toBe(
        Math.floor(stored.passwordChangedAt!.getTime() / 1000),
      );

      // The other device is signed out.
      expect(errorCode(await devices(tablet).expect(401))).toBe("DEVICE_SIGNED_OUT");
      await refresh(tablet).expect(401);
      // This device's earlier tokens stop working; the new ones work.
      expect(errorCode(await devices(phone).expect(401))).toBe("DEVICE_SIGNED_OUT");
      await refresh(phone).expect(401);
      await devices(renewed).expect(200);
      await refresh(renewed).expect(200);
      expect(await prisma.device.count({ where: { userId: user.id, revokedAt: null } })).toBe(1);

      await signIn(user.email, NEW_PASSWORD);
      await waitForMail(user.email, CHANGED_SUBJECT);
    });

    it("needs an access token", async () => {
      await request(http())
        .post("/v1/auth/password/change")
        .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD })
        .expect(401);
    });
  });

  describe("PATCH /admin/users/{id}", () => {
    it("changes the email, informs both addresses and keeps devices signed in", async () => {
      const user = await createUser();
      const tokens = await signIn(user.email);
      const email = newEmail();

      const res = await admin.patch(`/v1/admin/users/${user.id}`, { email }).expect(200);
      expect(res.body as UserSummary).toMatchObject({ id: user.id, email });

      for (const to of [user.email, email]) {
        const mail = await waitForMail(to, EMAIL_CHANGED_SUBJECT);
        expect(mail.Text).toContain(user.email);
        expect(mail.Text).toContain(email);
      }
      await devices(tokens).expect(200);
      await refresh(tokens).expect(200);
      await login(user.email).expect(401);
      await signIn(email);
    });

    it("refuses an email another user has, in any case", async () => {
      const user = await createUser();
      const other = await createUser();
      const res = await admin
        .patch(`/v1/admin/users/${user.id}`, { email: other.email.toUpperCase() })
        .expect(409);
      expect(errorCode(res)).toBe("EMAIL_ALREADY_USED");
      await admin.patch(`/v1/admin/users/${user.id}`, { email: "not-an-email" }).expect(400);
      await admin.patch(`/v1/admin/users/${randomUUID()}`, { name: "Nobody" }).expect(404);
    });

    it("changes the name", async () => {
      const user = await createUser();
      const res = await admin
        .patch(`/v1/admin/users/${user.id}`, { name: "  Ana Anderson " })
        .expect(200);
      expect(res.body as UserSummary).toMatchObject({ name: "Ana Anderson", email: user.email });
    });
  });
});
