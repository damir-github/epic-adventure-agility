import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import { Controller, Get, type INestApplication, Module } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";

import { totpCodeAt } from "../../src/admin-auth/totp.js";
import type { AuthTokens } from "../../src/app-auth/app-auth.dto.js";
import { AppAuth } from "../../src/app-auth/app-auth.guard.js";
import { createApp } from "../../src/app.js";
import type { ErrorBody } from "../../src/common/errors.js";
import { hashPassword } from "../../src/common/passwords.js";
import { PrismaService } from "../../src/database/prisma.service.js";
import type { Me } from "../../src/me/me.dto.js";
import { RedisService } from "../../src/redis/redis.service.js";
import type {
  AdminTermsVersionList,
  TermsKind,
  TermsVersionInfo,
} from "../../src/terms/terms.dto.js";
import { Browser } from "../browser.js";
import { testConfig } from "../test-config.js";

/** An ordinary app route: behind the terms gate. */
@Controller("probe")
class ProbeController {
  @Get("gated")
  @AppAuth()
  gated(): { ok: true } {
    return { ok: true };
  }
}

@Module({ controllers: [ProbeController] })
class ProbeModule {}

const ADMIN_PASSWORD = "correct horse battery";
const PASSWORD = "agility weave poles 12";

function errorCode(res: request.Response): string {
  return (res.body as ErrorBody).error.code;
}

// Needs the local stack (`pnpm stack:up`). Runs on its own after the other integration suites
// (Jest project `serial`): a published version gates every user in the database.
describe("Terms and privacy acceptance (integration)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
  let admin: Browser;
  const http = (): App => app.getHttpServer() as App;
  const marker = `t${randomUUID().slice(0, 8)}`;
  const adminEmail = `admin-${randomUUID()}@test.example`;
  let passwordHash: string;
  let versionNo = 0;

  async function createUser(): Promise<{ id: string; email: string }> {
    const email = `${marker}-${randomUUID().slice(0, 8)}@test.example`;
    const user = await prisma.user.create({
      data: {
        email,
        name: "Ana Handler",
        status: "active",
        passwordHash,
        passwordChangedAt: new Date(),
      },
    });
    return { id: user.id, email };
  }

  async function signIn(email: string): Promise<AuthTokens> {
    const device = {
      installId: randomUUID(),
      platform: "ios",
      model: "iPhone 15",
      osVersion: "18.1",
      appVersion: "1.2.0",
    };
    const res = await request(http())
      .post("/v1/auth/login")
      .send({ email, password: PASSWORD, device })
      .expect(200);
    return res.body as AuthTokens;
  }

  const get = (tokens: AuthTokens, path: string) =>
    request(http()).get(`/v1${path}`).set("Authorization", `Bearer ${tokens.accessToken}`);

  const me = async (tokens: AuthTokens): Promise<Me> =>
    (await get(tokens, "/me").expect(200)).body as Me;

  const accept = (tokens: AuthTokens, versionIds: unknown) =>
    request(http())
      .post("/v1/me/terms/accept")
      .set("Authorization", `Bearer ${tokens.accessToken}`)
      .send({ versionIds });

  async function publish(kind: TermsKind): Promise<TermsVersionInfo> {
    versionNo += 1;
    const version = `${marker}-${versionNo}`;
    const res = await admin
      .post("/v1/admin/terms-versions", {
        kind,
        version,
        url: `https://school.example/${kind}/${version}`,
      })
      .expect(201);
    return res.body as TermsVersionInfo;
  }

  async function adminList(): Promise<AdminTermsVersionList> {
    return (await admin.get("/v1/admin/terms-versions").expect(200)).body as AdminTermsVersionList;
  }

  beforeAll(async () => {
    app = await createApp(testConfig(), [ProbeModule]);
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
    await prisma.termsVersion.deleteMany({ where: { version: { startsWith: `${marker}-` } } });
    await redis.del("terms:current");
    await prisma.user.deleteMany({ where: { email: { startsWith: `${marker}-` } } });
    await prisma.admin.deleteMany({ where: { email: adminEmail } });
    await app.close();
  });

  describe("admin: /admin/terms-versions", () => {
    it("publishes versions that become current, and lists them with acceptance counts", async () => {
      const terms = await publish("terms");
      const privacy = await publish("privacy");
      expect(terms).toMatchObject({ kind: "terms", url: expect.stringMatching(/^https:/) });

      const list = await adminList();
      const byId = new Map(list.items.map((v) => [v.id, v]));
      expect(byId.get(terms.id)).toMatchObject({ current: true, acceptedCount: 0 });
      expect(byId.get(privacy.id)).toMatchObject({ current: true, acceptedCount: 0 });
      expect(list.items.filter((v) => v.current)).toHaveLength(2);
      expect(list.activeUserCount).toBe(await prisma.user.count({ where: { status: "active" } }));

      // A newer version replaces the current one of its kind.
      const newer = await publish("terms");
      const after = new Map((await adminList()).items.map((v) => [v.id, v]));
      expect(after.get(newer.id)!.current).toBe(true);
      expect(after.get(terms.id)!.current).toBe(false);
      expect(after.get(privacy.id)!.current).toBe(true);
    });

    it("refuses a duplicate version, a non-HTTPS URL and requests without an admin session", async () => {
      const terms = await publish("terms");
      const dup = await admin
        .post("/v1/admin/terms-versions", { kind: "terms", version: terms.version, url: terms.url })
        .expect(409);
      expect(errorCode(dup)).toBe("TERMS_VERSION_EXISTS");
      // The same name for the other kind is fine.
      await admin
        .post("/v1/admin/terms-versions", {
          kind: "privacy",
          version: terms.version,
          url: "https://school.example/privacy",
        })
        .expect(201);

      await admin
        .post("/v1/admin/terms-versions", {
          kind: "terms",
          version: `${marker}-http`,
          url: "http://school.example/terms",
        })
        .expect(400);
      await admin
        .post("/v1/admin/terms-versions", {
          kind: "other",
          version: `${marker}-kind`,
          url: "https://school.example/terms",
        })
        .expect(400);
      await request(http()).get("/v1/admin/terms-versions").expect(401);
    });
  });

  describe("app: /me and the terms gate", () => {
    it("GET /me returns profile, devices and pending versions; gated routes answer 403", async () => {
      const terms = await publish("terms");
      const privacy = await publish("privacy");
      const user = await createUser();
      const tokens = await signIn(user.email);

      const body = await me(tokens);
      expect(body).toMatchObject({ id: user.id, email: user.email, status: "active" });
      expect(body.devices.limit).toBe(3);
      expect(body.devices.items).toEqual([
        expect.objectContaining({ id: tokens.deviceId, current: true }),
      ]);
      expect(body.pendingTerms.map((v) => v.id).sort()).toEqual([terms.id, privacy.id].sort());
      expect(body.terms.every((v) => v.acceptedAt === null)).toBe(true);

      expect(errorCode(await get(tokens, "/probe/gated").expect(403))).toBe("TERMS_NOT_ACCEPTED");
      expect(
        errorCode(
          await request(http())
            .post("/v1/auth/password/change")
            .set("Authorization", `Bearer ${tokens.accessToken}`)
            .send({ currentPassword: PASSWORD, newPassword: "new agility password 34" })
            .expect(403),
        ),
      ).toBe("TERMS_NOT_ACCEPTED");
      // Open while terms are pending: me, devices, sign-out.
      await get(tokens, "/devices").expect(200);
      await request(http())
        .post("/v1/auth/logout")
        .set("Authorization", `Bearer ${tokens.accessToken}`)
        .expect(204);
    });

    it("POST /me/terms/accept records the acceptance and opens the app", async () => {
      await publish("terms");
      await publish("privacy");
      const user = await createUser();
      const tokens = await signIn(user.email);
      const pending = (await me(tokens)).pendingTerms;

      // Accepting only one keeps the gate closed.
      await accept(tokens, [pending[0]!.id]).expect(204);
      expect((await me(tokens)).pendingTerms).toHaveLength(1);
      await get(tokens, "/probe/gated").expect(403);

      await accept(
        tokens,
        pending.map((v) => v.id),
      ).expect(204);
      const body = await me(tokens);
      expect(body.pendingTerms).toEqual([]);
      expect(body.terms.every((v) => v.acceptedAt !== null)).toBe(true);
      await get(tokens, "/probe/gated").expect(200);
      // Accepting again changes nothing.
      await accept(
        tokens,
        pending.map((v) => v.id),
      ).expect(204);
      expect(await prisma.termsAcceptance.count({ where: { userId: user.id } })).toBe(2);

      const counts = new Map((await adminList()).items.map((v) => [v.id, v.acceptedCount]));
      for (const v of pending) expect(counts.get(v.id)).toBe(1);
    });

    it("publishing a newer version makes it pending again at once", async () => {
      await publish("terms");
      const oldPrivacy = await publish("privacy");
      const user = await createUser();
      const tokens = await signIn(user.email);
      await accept(
        tokens,
        (await me(tokens)).pendingTerms.map((v) => v.id),
      ).expect(204);
      await get(tokens, "/probe/gated").expect(200); // warms the cache

      const newPrivacy = await publish("privacy");
      expect(errorCode(await get(tokens, "/probe/gated").expect(403))).toBe("TERMS_NOT_ACCEPTED");
      expect((await me(tokens)).pendingTerms.map((v) => v.id)).toEqual([newPrivacy.id]);

      // The replaced version can no longer be accepted.
      const stale = await accept(tokens, [oldPrivacy.id]).expect(409);
      expect(errorCode(stale)).toBe("TERMS_VERSION_NOT_CURRENT");
      expect((stale.body as ErrorBody).error.details).toEqual({ versionIds: [oldPrivacy.id] });

      await accept(tokens, [newPrivacy.id]).expect(204);
      await get(tokens, "/probe/gated").expect(200);
    });

    it("the gate works from the database when the cache is empty", async () => {
      await publish("terms");
      await publish("privacy");
      const user = await createUser();
      const tokens = await signIn(user.email);
      await redis.del("terms:current", `terms-accepted:${user.id}`);
      await get(tokens, "/probe/gated").expect(403);

      await accept(
        tokens,
        (await me(tokens)).pendingTerms.map((v) => v.id),
      ).expect(204);
      await redis.del("terms:current", `terms-accepted:${user.id}`);
      await get(tokens, "/probe/gated").expect(200);
      expect(await redis.get(`terms-accepted:${user.id}`)).toBe(await redis.get("terms:current"));
    });

    it("validates the accepted IDs", async () => {
      const user = await createUser();
      const tokens = await signIn(user.email);
      await accept(tokens, []).expect(400);
      await accept(tokens, ["not-a-uuid"]).expect(400);
      expect(errorCode(await accept(tokens, [randomUUID()]).expect(409))).toBe(
        "TERMS_VERSION_NOT_CURRENT",
      );
      await request(http()).get("/v1/me").expect(401);
    });
  });
});
