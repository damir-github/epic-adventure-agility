import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";

import { totpCodeAt } from "../src/admin-auth/totp.js";
import type { AuthTokens, DeviceRegistration } from "../src/app-auth/app-auth.dto.js";
import { AuthStatusCache, STATUS_TTL_S } from "../src/app-auth/auth-status.cache.js";
import { createApp } from "../src/app.js";
import type { ErrorBody } from "../src/common/errors.js";
import { hashPassword } from "../src/common/passwords.js";
import { PrismaService } from "../src/database/prisma.service.js";
import type { UserStatus } from "../src/generated/prisma/client.js";
import { RedisService } from "../src/redis/redis.service.js";
import type { UserSummary } from "../src/users/users.dto.js";
import { Browser } from "./browser.js";
import { testConfig } from "./test-config.js";

const ADMIN_PASSWORD = "correct horse battery";
const PASSWORD = "agility weave poles 12";

function errorCode(res: request.Response): string {
  return (res.body as ErrorBody).error.code;
}

function newDevice(): DeviceRegistration {
  return {
    installId: randomUUID(),
    platform: "android",
    model: "Pixel 9",
    osVersion: "15",
    appVersion: "1.2.0",
  };
}

// Needs the local stack (`pnpm stack:up`): PostgreSQL and Redis; migrations applied.
describe("Immediate revocation and blocking (integration)", () => {
  const config = testConfig();
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
  let admin: Browser;
  const http = (): App => app.getHttpServer() as App;
  const marker = `t${randomUUID().slice(0, 8)}`;
  const adminEmail = `admin-${randomUUID()}@test.example`;
  let passwordHash: string;

  async function createUser(status: UserStatus = "active"): Promise<{ id: string; email: string }> {
    const email = `${marker}-${randomUUID().slice(0, 8)}@test.example`;
    const user = await prisma.user.create({
      data: {
        email,
        name: "Ana Handler",
        status,
        passwordHash: status === "invited" ? null : passwordHash,
        passwordChangedAt: status === "invited" ? null : new Date(),
      },
    });
    return { id: user.id, email };
  }

  function login(email: string, device = newDevice()) {
    return request(http()).post("/v1/auth/login").send({ email, password: PASSWORD, device });
  }

  async function signIn(email: string): Promise<AuthTokens> {
    return (await login(email).expect(200)).body as AuthTokens;
  }

  /** An authenticated app request. */
  function devices(tokens: AuthTokens) {
    return request(http()).get("/v1/devices").set("Authorization", `Bearer ${tokens.accessToken}`);
  }

  beforeAll(async () => {
    app = await createApp(config);
    await app.init();
    prisma = app.get(PrismaService);
    redis = app.get(RedisService);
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
    await app.close();
  });

  it("checks every app request against the user and device status cache", async () => {
    const user = await createUser();
    const tokens = await signIn(user.email);
    await redis.del(`user:${user.id}`, `device:${tokens.deviceId}`);

    await devices(tokens).expect(200);
    expect(JSON.parse((await redis.get(`user:${user.id}`))!)).toMatchObject({ status: "active" });
    expect(JSON.parse((await redis.get(`device:${tokens.deviceId}`))!)).toEqual({
      userId: user.id,
      revoked: false,
    });
    const ttl = await redis.ttl(`user:${user.id}`);
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(STATUS_TTL_S);
  });

  it("blocking fails the next request of every device, without waiting for the cache TTL", async () => {
    const user = await createUser();
    const phone = await signIn(user.email);
    const tablet = await signIn(user.email);
    // Warm the cache: both entries say active.
    await devices(phone).expect(200);
    await devices(tablet).expect(200);

    const res = await admin.post(`/v1/admin/users/${user.id}/block`).expect(200);
    expect((res.body as UserSummary).status).toBe("blocked");

    for (const tokens of [phone, tablet]) {
      expect(errorCode(await devices(tokens).expect(401))).toBe("ACCOUNT_BLOCKED");
      await request(http())
        .post("/v1/auth/refresh")
        .send({ refreshToken: tokens.refreshToken })
        .expect(401);
    }
    expect(await prisma.device.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
    expect(errorCode(await login(user.email).expect(403))).toBe("ACCOUNT_BLOCKED");
  });

  it("after unblocking the user signs in again; old devices stay signed out", async () => {
    const user = await createUser();
    const old = await signIn(user.email);
    await admin.post(`/v1/admin/users/${user.id}/block`).expect(200);
    // Blocking twice changes nothing.
    await admin.post(`/v1/admin/users/${user.id}/block`).expect(200);

    const res = await admin.post(`/v1/admin/users/${user.id}/unblock`).expect(200);
    expect((res.body as UserSummary).status).toBe("active");

    expect(errorCode(await devices(old).expect(401))).toBe("DEVICE_SIGNED_OUT");
    await request(http())
      .post("/v1/auth/refresh")
      .send({ refreshToken: old.refreshToken })
      .expect(401);

    const fresh = await signIn(user.email);
    await devices(fresh).expect(200);
  });

  it("a revoked device fails its next request", async () => {
    const user = await createUser();
    const phone = await signIn(user.email);
    const tablet = await signIn(user.email);
    await devices(tablet).expect(200);

    await request(http())
      .delete(`/v1/devices/${tablet.deviceId}`)
      .set("Authorization", `Bearer ${phone.accessToken}`)
      .expect(204);
    expect(errorCode(await devices(tablet).expect(401))).toBe("DEVICE_SIGNED_OUT");
    await devices(phone).expect(200);
  });

  it("a changed password fails access tokens issued before it", async () => {
    const user = await createUser();
    const tokens = await signIn(user.email);
    await devices(tokens).expect(200);

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordChangedAt: new Date(Date.now() + 5000) },
    });
    await app.get(AuthStatusCache).userChanged(user.id);
    expect(errorCode(await devices(tokens).expect(401))).toBe("DEVICE_SIGNED_OUT");
  });

  it("a request that read the old status cannot put it back into the cache", async () => {
    const user = await createUser();
    const tokens = await signIn(user.email);
    await redis.del(`user:${user.id}`);

    // Block in the database; the cache is updated after the commit…
    await prisma.user.update({ where: { id: user.id }, data: { status: "blocked" } });
    await app.get(AuthStatusCache).userChanged(user.id);
    // …and a late fill with the old value (SET NX) does not overwrite it.
    await redis.set(
      `user:${user.id}`,
      JSON.stringify({ status: "active", pwd: 0 }),
      "EX",
      60,
      "NX",
    );
    expect(errorCode(await devices(tokens).expect(401))).toBe("ACCOUNT_BLOCKED");
  });

  it("refuses the login ticket of a user blocked meanwhile", async () => {
    const user = await createUser();
    for (let i = 0; i < 3; i++) await signIn(user.email);
    const res = await login(user.email).expect(409);
    const ticket = (res.body as { error: { details: { loginTicket: string } } }).error.details
      .loginTicket;
    await admin.post(`/v1/admin/users/${user.id}/block`).expect(200);
    const listed = await request(http())
      .get("/v1/devices")
      .set("Authorization", `Bearer ${ticket}`)
      .expect(401);
    expect(errorCode(listed)).toBe("ACCOUNT_BLOCKED");
  });

  describe("admin block and unblock", () => {
    it("need a signed-in admin and an existing user", async () => {
      const user = await createUser();
      await request(http()).post(`/v1/admin/users/${user.id}/block`).expect(401);
      const missing = await admin.post(`/v1/admin/users/${randomUUID()}/block`).expect(404);
      expect(errorCode(missing)).toBe("USER_NOT_FOUND");
      await admin.post(`/v1/admin/users/${randomUUID()}/unblock`).expect(404);
    });

    it("unblocking a user who never set a password makes them invited again", async () => {
      const user = await createUser("invited");
      await admin.post(`/v1/admin/users/${user.id}/block`).expect(200);
      const res = await admin.post(`/v1/admin/users/${user.id}/unblock`).expect(200);
      expect((res.body as UserSummary).status).toBe("invited");
      expect(JSON.parse((await redis.get(`user:${user.id}`))!)).toMatchObject({
        status: "invited",
      });
    });
  });
});
