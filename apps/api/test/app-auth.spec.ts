import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import type { INestApplication } from "@nestjs/common";
import { decodeJwt, decodeProtectedHeader } from "jose";
import request from "supertest";
import type { App } from "supertest/types.js";

import type {
  AuthTokens,
  DeviceLimitErrorBody,
  DeviceList,
  DeviceRegistration,
} from "../src/app-auth/app-auth.dto.js";
import { installIdHash } from "../src/app-auth/app-auth.service.js";
import { createApp } from "../src/app.js";
import type { ErrorBody } from "../src/common/errors.js";
import { hashPassword } from "../src/common/passwords.js";
import { hashToken } from "../src/common/tokens.js";
import { PrismaService } from "../src/database/prisma.service.js";
import type { UserStatus } from "../src/generated/prisma/client.js";
import { RedisService } from "../src/redis/redis.service.js";
import { testConfig } from "./test-config.js";

const PASSWORD = "agility weave poles 12";
const MINUTE = 60 * 1000;

function errorCode(res: request.Response): string {
  return (res.body as ErrorBody).error.code;
}

function newDevice(model = "iPhone 15"): DeviceRegistration {
  return {
    installId: randomUUID(),
    platform: "ios",
    model,
    osVersion: "18.1",
    appVersion: "1.2.0",
  };
}

// Needs the local stack (`pnpm stack:up`): PostgreSQL and Redis; migrations applied.
describe("App sign-in, tokens and devices (integration)", () => {
  const config = testConfig();
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
  const http = (): App => app.getHttpServer() as App;
  const marker = `t${randomUUID().slice(0, 8)}`;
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

  function login(email: string, device: DeviceRegistration, password = PASSWORD) {
    return request(http()).post("/v1/auth/login").send({ email, password, device });
  }

  async function signIn(email: string, device = newDevice()): Promise<AuthTokens> {
    const res = await login(email, device).expect(200);
    return res.body as AuthTokens;
  }

  function refresh(refreshToken: string) {
    return request(http()).post("/v1/auth/refresh").send({ refreshToken });
  }

  function listDevices(bearer: string) {
    return request(http()).get("/v1/devices").set("Authorization", `Bearer ${bearer}`);
  }

  function signOutDevice(bearer: string, id: string) {
    return request(http()).delete(`/v1/devices/${id}`).set("Authorization", `Bearer ${bearer}`);
  }

  async function activeDevices(userId: string): Promise<number> {
    return prisma.device.count({ where: { userId, revokedAt: null } });
  }

  beforeAll(async () => {
    app = await createApp(config);
    await app.init();
    prisma = app.get(PrismaService);
    redis = app.get(RedisService);
    passwordHash = await hashPassword(PASSWORD);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: `${marker}-` } } });
    await app.close();
  });

  describe("POST /auth/login", () => {
    it("returns an EdDSA access token (15 minutes; sub, did, pwd) and a refresh token", async () => {
      const user = await createUser();
      const before = Date.now();
      const tokens = await signIn(user.email);

      expect(decodeProtectedHeader(tokens.accessToken)).toMatchObject({ alg: "EdDSA" });
      const claims = decodeJwt(tokens.accessToken);
      const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(claims).toMatchObject({
        sub: user.id,
        did: tokens.deviceId,
        pwd: Math.floor(stored.passwordChangedAt!.getTime() / 1000),
      });
      expect(claims.exp! - claims.iat!).toBe(15 * 60);
      const expiresIn = Date.parse(tokens.accessTokenExpiresAt) - before;
      expect(expiresIn).toBeGreaterThan(14 * MINUTE);
      // `exp` is in whole seconds, after `before`.
      expect(expiresIn).toBeLessThanOrEqual(15 * MINUTE + 2000);

      const token = await prisma.refreshToken.findUniqueOrThrow({
        where: { tokenHash: hashToken(tokens.refreshToken) },
      });
      expect(token.deviceId).toBe(tokens.deviceId);
    });

    it("refuses a wrong password, an unknown email and an invited user with one generic error", async () => {
      const user = await createUser();
      const invited = await createUser("invited");
      for (const [email, password] of [
        [user.email, "wrong password 123"],
        [`${marker}-nobody@test.example`, PASSWORD],
        [invited.email, PASSWORD],
      ] as const) {
        const res = await login(email, newDevice(), password).expect(401);
        expect(errorCode(res)).toBe("INVALID_CREDENTIALS");
      }
      expect(await prisma.device.count({ where: { userId: invited.id } })).toBe(0);
    });

    it("refuses a blocked user", async () => {
      const user = await createUser("blocked");
      const res = await login(user.email, newDevice()).expect(403);
      expect(errorCode(res)).toBe("ACCOUNT_BLOCKED");
      expect(await prisma.device.count({ where: { userId: user.id } })).toBe(0);
    });

    it("reuses the device row for the same install ID and stores only its hash", async () => {
      const user = await createUser();
      const device = newDevice();
      const first = await signIn(user.email, device);
      const second = await signIn(user.email, { ...device, appVersion: "1.3.0" });

      expect(second.deviceId).toBe(first.deviceId);
      const rows = await prisma.device.findMany({ where: { userId: user.id } });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        installIdHash: installIdHash(user.id, device.installId),
        appVersion: "1.3.0",
      });
      expect(JSON.stringify(rows[0])).not.toContain(device.installId);

      // The earlier sign-in's refresh token stops working, without signing the device out.
      expect(errorCode(await refresh(first.refreshToken).expect(401))).toBe(
        "REFRESH_TOKEN_INVALID",
      );
      await refresh(second.refreshToken).expect(200);
    });

    it("validates the device information", async () => {
      const user = await createUser();
      await login(user.email, { ...newDevice(), platform: "windows" as "ios" }).expect(400);
      await login(user.email, { ...newDevice(), appVersion: "latest" }).expect(400);
      const { installId: _omit, ...noInstallId } = newDevice();
      await login(user.email, noInstallId as DeviceRegistration).expect(400);
    });
  });

  describe("POST /auth/refresh", () => {
    it("rotates the refresh token", async () => {
      const user = await createUser();
      const first = await signIn(user.email);
      const res = await refresh(first.refreshToken).expect(200);
      const second = res.body as AuthTokens;

      expect(second.deviceId).toBe(first.deviceId);
      expect(second.refreshToken).not.toBe(first.refreshToken);
      expect(decodeJwt(second.accessToken)).toMatchObject({ sub: user.id, did: first.deviceId });
      const third = (await refresh(second.refreshToken).expect(200)).body as AuthTokens;

      const rows = await prisma.refreshToken.findMany({ where: { deviceId: first.deviceId } });
      expect(rows).toHaveLength(3);
      expect(new Set(rows.map((r) => r.familyId)).size).toBe(1);
      const current = rows.find((r) => r.tokenHash === hashToken(third.refreshToken));
      expect(current?.usedAt).toBeNull();
    });

    it("revokes the device when an old refresh token is used again", async () => {
      const user = await createUser();
      const first = await signIn(user.email);
      const second = (await refresh(first.refreshToken).expect(200)).body as AuthTokens;

      const reuse = await refresh(first.refreshToken).expect(401);
      expect(errorCode(reuse)).toBe("REFRESH_TOKEN_INVALID");
      const device = await prisma.device.findUniqueOrThrow({ where: { id: first.deviceId } });
      expect(device.revokedAt).not.toBeNull();
      // The newest token of the family no longer works either.
      await refresh(second.refreshToken).expect(401);
      expect(await activeDevices(user.id)).toBe(0);
    });

    it("refuses an unknown token, an expired one and one of a blocked user", async () => {
      expect(errorCode(await refresh("not-a-token").expect(401))).toBe("REFRESH_TOKEN_INVALID");
      await refresh("A".repeat(43)).expect(401);

      const user = await createUser();
      const expired = await signIn(user.email);
      await prisma.refreshToken.update({
        where: { tokenHash: hashToken(expired.refreshToken) },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      await refresh(expired.refreshToken).expect(401);

      const blocked = await signIn(user.email);
      await prisma.user.update({ where: { id: user.id }, data: { status: "blocked" } });
      await refresh(blocked.refreshToken).expect(401);
    });
  });

  describe("POST /auth/logout", () => {
    it("revokes the device and frees its place", async () => {
      const user = await createUser();
      const signedIn = await Promise.all([1, 2, 3].map(() => signIn(user.email)));
      const leaving = signedIn[0]!;

      await request(http())
        .post("/v1/auth/logout")
        .set("Authorization", `Bearer ${leaving.accessToken}`)
        .expect(204);
      const device = await prisma.device.findUniqueOrThrow({ where: { id: leaving.deviceId } });
      expect(device.revokedAt).not.toBeNull();
      await refresh(leaving.refreshToken).expect(401);
      expect(await activeDevices(user.id)).toBe(2);
      await signIn(user.email);
    });

    it("needs an access token", async () => {
      const res = await request(http()).post("/v1/auth/logout").expect(401);
      expect(errorCode(res)).toBe("ACCESS_TOKEN_INVALID");
      await request(http())
        .post("/v1/auth/logout")
        .set("Authorization", "Bearer not.a.jwt")
        .expect(401);
    });
  });

  describe("device limit", () => {
    it("answers a 4th device with 409, the devices and a login ticket; signing one out lets it in", async () => {
      const user = await createUser();
      const models = ["iPhone 15", "iPad Air", "Galaxy S23"];
      const signedIn: AuthTokens[] = [];
      for (const model of models) signedIn.push(await signIn(user.email, newDevice(model)));

      const fourth = newDevice("Pixel 9");
      const res = await login(user.email, fourth).expect(409);
      const { error } = res.body as DeviceLimitErrorBody;
      expect(error.code).toBe("DEVICE_LIMIT_REACHED");
      expect(error.details.devices.map((d) => d.model).sort()).toEqual([...models].sort());
      for (const d of error.details.devices) {
        expect(d.current).toBe(false);
        expect(Date.parse(d.lastSeenAt)).not.toBeNaN();
      }
      const ticketExpiresIn = Date.parse(error.details.loginTicketExpiresAt) - Date.now();
      expect(ticketExpiresIn).toBeGreaterThan(0);
      expect(ticketExpiresIn).toBeLessThanOrEqual(10 * MINUTE);
      expect(await activeDevices(user.id)).toBe(3);

      const ticket = error.details.loginTicket;
      // The ticket is no access token.
      await request(http())
        .post("/v1/auth/logout")
        .set("Authorization", `Bearer ${ticket}`)
        .expect(401);
      const listed = (await listDevices(ticket).expect(200)).body as DeviceList;
      expect(listed.items).toHaveLength(3);
      expect(listed.limit).toBe(3);

      const oldest = error.details.devices.find((d) => d.model === "iPhone 15")!;
      await signOutDevice(ticket, oldest.id).expect(204);
      expect(await activeDevices(user.id)).toBe(2);
      await refresh(signedIn[0]!.refreshToken).expect(401);

      const retried = await signIn(user.email, fourth);
      expect(await activeDevices(user.id)).toBe(3);
      expect(retried.deviceId).not.toBe(oldest.id);
    });

    it("never leaves more than 3 active devices after parallel sign-ins from 4 new devices", async () => {
      const user = await createUser();
      const results = await Promise.all(
        [1, 2, 3, 4].map((n) => login(user.email, newDevice(`Phone ${n}`))),
      );
      const statuses = results.map((r) => r.status).sort();
      expect(statuses).toEqual([200, 200, 200, 409]);
      expect(await activeDevices(user.id)).toBe(3);
    });

    it("gives a signed-out install a new device ID", async () => {
      const user = await createUser();
      const device = newDevice();
      const first = await signIn(user.email, device);
      await request(http())
        .post("/v1/auth/logout")
        .set("Authorization", `Bearer ${first.accessToken}`)
        .expect(204);

      const again = await signIn(user.email, device);
      expect(again.deviceId).not.toBe(first.deviceId);
      expect(await prisma.device.count({ where: { userId: user.id } })).toBe(1);
    });
  });

  describe("/devices", () => {
    it("lists the user's signed-in devices and marks the current one", async () => {
      const user = await createUser();
      const mine = await signIn(user.email, newDevice("iPhone 15"));
      const other = await signIn(user.email, newDevice("iPad Air"));

      const res = await listDevices(mine.accessToken).expect(200);
      const list = res.body as DeviceList;
      expect(list.items).toHaveLength(2);
      expect(list.items.find((d) => d.id === mine.deviceId)).toMatchObject({
        model: "iPhone 15",
        platform: "ios",
        current: true,
      });
      expect(list.items.find((d) => d.id === other.deviceId)?.current).toBe(false);
    });

    it("signs out only the user's own devices", async () => {
      const user = await createUser();
      const stranger = await createUser();
      const mine = await signIn(user.email);
      const theirs = await signIn(stranger.email);

      const res = await signOutDevice(mine.accessToken, theirs.deviceId).expect(404);
      expect(errorCode(res)).toBe("DEVICE_NOT_FOUND");
      expect(await activeDevices(stranger.id)).toBe(1);
      await signOutDevice(mine.accessToken, "not-a-uuid").expect(400);
      await listDevices("").expect(401);
    });

    it("writes last_seen_at at most every 10 minutes per device", async () => {
      const user = await createUser();
      const tokens = await signIn(user.email);
      const setLastSeen = (minutesAgo: number) =>
        prisma.device.update({
          where: { id: tokens.deviceId },
          data: { lastSeenAt: new Date(Date.now() - minutesAgo * MINUTE) },
        });
      const lastSeen = async () =>
        (await prisma.device.findUniqueOrThrow({ where: { id: tokens.deviceId } })).lastSeenAt;

      // Less than 10 minutes ago: not written again.
      const recent = await setLastSeen(5);
      await listDevices(tokens.accessToken).expect(200);
      expect(await lastSeen()).toEqual(recent.lastSeenAt);

      // Older, but the device was seen within 10 minutes (Redis): still not written.
      const old = await setLastSeen(11);
      await listDevices(tokens.accessToken).expect(200);
      expect(await lastSeen()).toEqual(old.lastSeenAt);

      // Once the 10 minutes have passed: written once.
      await redis.del(`device-seen:${tokens.deviceId}`);
      const before = Date.now();
      await listDevices(tokens.accessToken).expect(200);
      const written = await lastSeen();
      expect(written.getTime()).toBeGreaterThanOrEqual(before - 1000);
      await listDevices(tokens.accessToken).expect(200);
      expect(await lastSeen()).toEqual(written);
    });
  });
});
