import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import { Get, type INestApplication, Module } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";

import { AdminController } from "../src/admin-auth/admin-session.guard.js";
import { IDLE_TIMEOUT_MS, MAX_TOTP_FAILURES } from "../src/admin-auth/admin-auth.service.js";
import { CSRF_COOKIE, csrfTokenFor, hashToken, SESSION_COOKIE } from "../src/admin-auth/cookies.js";
import { hashPassword } from "../src/admin-auth/passwords.js";
import { totpCodeAt } from "../src/admin-auth/totp.js";
import { createApp } from "../src/app.js";
import type { ErrorBody } from "../src/common/errors.js";
import { PrismaService } from "../src/database/prisma.service.js";
import { testConfig } from "./test-config.js";

/** A route for verified admins only, to test the guard before real admin pages exist. */
@AdminController("probe", "test")
class ProbeController {
  @Get()
  get(): { ok: true } {
    return { ok: true };
  }
}

@Module({ controllers: [ProbeController] })
class ProbeModule {}

const PASSWORD = "correct horse battery";

/** Cookies of one browser. Supertest's cookie jar drops `Secure` cookies over http, so by hand. */
class Browser {
  cookies = new Map<string, string>();

  constructor(private readonly http: () => App) {}

  get session(): string | undefined {
    return this.cookies.get(SESSION_COOKIE);
  }

  private headers(csrf: boolean): Record<string, string> {
    const headers: Record<string, string> = {};
    if (this.cookies.size > 0) {
      headers.Cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    }
    const token = this.cookies.get(CSRF_COOKIE);
    if (csrf && token) headers["X-CSRF-Token"] = token;
    return headers;
  }

  private store(res: request.Response): request.Response {
    const setCookie = res.headers["set-cookie"] as unknown as string[] | undefined;
    for (const line of setCookie ?? []) {
      const [pair] = line.split(";");
      const index = pair!.indexOf("=");
      const name = pair!.slice(0, index);
      const value = pair!.slice(index + 1);
      if (value === "" || /expires=Thu, 01 Jan 1970/i.test(line)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    return res;
  }

  post(path: string, body: object = {}, csrf = true): Call {
    return this.call(request(this.http()).post(path).set(this.headers(csrf)).send(body));
  }

  get(path: string, csrf = true): Call {
    return this.call(request(this.http()).get(path).set(this.headers(csrf)));
  }

  private call(test: request.Test): Call {
    const stored = Promise.resolve(test).then((res) => this.store(res));
    return Object.assign(stored, {
      expect: async (status: number) => {
        const res = await stored;
        expect(res.status).toBe(status);
        return res;
      },
    });
  }
}

/** A request whose cookies are stored; `.expect(status)` like Supertest. */
type Call = Promise<request.Response> & {
  expect(status: number): Promise<request.Response>;
};

// Needs the local stack (`pnpm stack:up`) and applied migrations.
describe("Admin authentication (integration)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = (): App => app.getHttpServer() as App;
  const emails: string[] = [];

  async function createAdmin(
    options: { status?: "active" | "disabled" } = {},
  ): Promise<{ email: string }> {
    const email = `admin-${randomUUID()}@test.example`;
    emails.push(email);
    await prisma.admin.create({
      data: {
        email,
        name: "Test Admin",
        passwordHash: await hashPassword(PASSWORD),
        status: options.status ?? "active",
      },
    });
    return { email };
  }

  /** Signs in for the first time and enrols; returns the signed-in browser and the secret. */
  async function enrolledAdmin(): Promise<{ browser: Browser; email: string; secret: string }> {
    const { email } = await createAdmin();
    const browser = new Browser(http);
    await browser.post("/v1/admin/auth/login", { email, password: PASSWORD }, false);
    const enrolment = await browser.post("/v1/admin/auth/totp/enrolment").expect(200);
    const secret = (enrolment.body as { secret: string }).secret.replaceAll(" ", "");
    await browser
      .post("/v1/admin/auth/totp/enrolment/confirm", { code: totpCodeAt(secret, Date.now()) })
      .expect(200);
    return { browser, email, secret };
  }

  beforeAll(async () => {
    app = await createApp(testConfig(), [ProbeModule]);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.admin.deleteMany({ where: { email: { in: emails } } });
    await app.close();
  });

  describe("password step", () => {
    it("answers a wrong password, an unknown email and a disabled admin with one generic error", async () => {
      const { email } = await createAdmin();
      const disabled = await createAdmin({ status: "disabled" });
      const attempts = [
        { email, password: "wrong password" },
        { email: `nobody-${randomUUID()}@test.example`, password: PASSWORD },
        { email: disabled.email, password: PASSWORD },
      ];
      for (const body of attempts) {
        const res = await request(http()).post("/v1/admin/auth/login").send(body).expect(401);
        expect(res.body).toEqual({
          error: { code: "INVALID_CREDENTIALS", message: "Email or password is not correct." },
        });
        expect(res.headers["set-cookie"]).toBeUndefined();
      }
    });

    it("matches the email case-insensitively", async () => {
      const { email } = await createAdmin();
      await request(http())
        .post("/v1/admin/auth/login")
        .send({ email: email.toUpperCase(), password: PASSWORD })
        .expect(200);
    });

    it("refuses an invalid body", async () => {
      const res = await request(http())
        .post("/v1/admin/auth/login")
        .send({ email: "not-an-email", password: PASSWORD, extra: true })
        .expect(400);
      expect((res.body as ErrorBody).error.code).toBe("BAD_REQUEST");
    });

    it("sets an HttpOnly, Secure, SameSite=Strict session cookie and a readable CSRF cookie", async () => {
      const { email } = await createAdmin();
      const res = await request(http())
        .post("/v1/admin/auth/login")
        .send({ email, password: PASSWORD })
        .expect(200);
      const cookies = res.headers["set-cookie"] as unknown as string[];
      const session = cookies.find((c) => c.startsWith(`${SESSION_COOKIE}=`));
      const csrf = cookies.find((c) => c.startsWith(`${CSRF_COOKIE}=`));
      expect(session).toMatch(/; Path=\/v1\/admin/);
      expect(session).toMatch(/; HttpOnly/);
      expect(session).toMatch(/; Secure/);
      expect(session).toMatch(/; SameSite=Strict/);
      expect(csrf).toMatch(/; Secure/);
      expect(csrf).toMatch(/; SameSite=Strict/);
      expect(csrf).not.toMatch(/HttpOnly/);
    });
  });

  describe("first sign-in: two-factor enrolment", () => {
    it("forces enrolment, stores the secret encrypted and signs in with a valid code", async () => {
      const { email } = await createAdmin();
      const browser = new Browser(http);

      const login = await browser.post(
        "/v1/admin/auth/login",
        { email, password: PASSWORD },
        false,
      );
      expect(login.status).toBe(200);
      expect(login.body).toMatchObject({ step: "enrol", admin: { email, name: "Test Admin" } });

      // Not signed in yet: verified routes refuse the pending session.
      const blocked = await browser.get("/v1/admin/probe");
      expect(blocked.status).toBe(403);
      expect((blocked.body as ErrorBody).error.code).toBe("TWO_FACTOR_REQUIRED");
      // The TOTP step needs enrolment first.
      const notEnrolled = await browser.post("/v1/admin/auth/totp", { code: "123456" });
      expect((notEnrolled.body as ErrorBody).error.code).toBe("TOTP_NOT_ENROLLED");

      const first = await browser.post("/v1/admin/auth/totp/enrolment").expect(200);
      const again = await browser.post("/v1/admin/auth/totp/enrolment").expect(200);
      const enrolment = first.body as { secret: string; otpauthUri: string; qrCode: string };
      expect(again.body).toEqual(enrolment);
      expect(enrolment.secret).toMatch(/^([A-Z2-7]{4} ){7}[A-Z2-7]{4}$/);
      expect(enrolment.otpauthUri).toMatch(/^otpauth:\/\/totp\//);
      expect(enrolment.qrCode).toMatch(/^data:image\/png;base64,/);

      const secret = enrolment.secret.replaceAll(" ", "");
      const stored = await prisma.admin.findUniqueOrThrow({ where: { email } });
      expect(stored.totpSecretEnc).toMatch(/^v1\./);
      expect(stored.totpSecretEnc).not.toContain(secret);
      expect(stored.totpEnabledAt).toBeNull();

      const wrong = await browser.post("/v1/admin/auth/totp/enrolment/confirm", { code: "000000" });
      expect(wrong.status).toBe(400);
      expect(wrong.body).toMatchObject({
        error: { code: "INVALID_TOTP_CODE", details: { attemptsLeft: MAX_TOTP_FAILURES - 1 } },
      });

      const pendingToken = browser.session!;
      const confirmed = await browser.post("/v1/admin/auth/totp/enrolment/confirm", {
        code: totpCodeAt(secret, Date.now()),
      });
      expect(confirmed.status).toBe(200);
      expect(confirmed.body).toMatchObject({ step: "done" });
      expect(browser.session).not.toBe(pendingToken);
      await browser.get("/v1/admin/probe").expect(200);
      await expect(prisma.admin.findUniqueOrThrow({ where: { email } })).resolves.toMatchObject({
        totpEnabledAt: expect.any(Date),
      });

      // The pending session's token stopped working when the session was renewed.
      const stale = new Browser(http);
      stale.cookies.set(SESSION_COOKIE, pendingToken);
      stale.cookies.set(CSRF_COOKIE, csrfTokenFor(pendingToken));
      expect((await stale.get("/v1/admin/auth/session")).status).toBe(401);
    });

    it("cannot enrol twice", async () => {
      const { browser } = await enrolledAdmin();
      const res = await browser.post("/v1/admin/auth/totp/enrolment");
      expect(res.status).toBe(409);
      expect((res.body as ErrorBody).error.code).toBe("TOTP_ALREADY_ENABLED");
    });
  });

  describe("later sign-ins: two-factor code", () => {
    it("requires a valid code (±1 step), each code only once", async () => {
      const { email, secret } = await enrolledAdmin();
      const browser = new Browser(http);
      const login = await browser.post(
        "/v1/admin/auth/login",
        { email, password: PASSWORD },
        false,
      );
      expect(login.body).toMatchObject({ step: "totp" });
      expect((await browser.get("/v1/admin/probe")).status).toBe(403);

      // Two steps old: outside the ±1 window.
      const old = await browser.post("/v1/admin/auth/totp", {
        code: totpCodeAt(secret, Date.now() - 90_000),
      });
      expect((old.body as ErrorBody).error.code).toBe("INVALID_TOTP_CODE");

      // One step ahead: inside the window (clock drift).
      const nextCode = totpCodeAt(secret, Date.now() + 30_000);
      const ok = await browser.post("/v1/admin/auth/totp", { code: nextCode });
      expect(ok.status).toBe(200);
      expect(ok.body).toMatchObject({ step: "done", admin: { email } });
      await browser.get("/v1/admin/probe").expect(200);

      // The same code cannot be used again (replay), even in another session.
      const other = new Browser(http);
      await other.post("/v1/admin/auth/login", { email, password: PASSWORD }, false);
      const replay = await other.post("/v1/admin/auth/totp", { code: nextCode });
      expect(replay.status).toBe(400);
      expect((replay.body as ErrorBody).error.code).toBe("INVALID_TOTP_CODE");
    });

    it(`ends the session after ${MAX_TOTP_FAILURES} wrong codes`, async () => {
      const { email } = await enrolledAdmin();
      const browser = new Browser(http);
      await browser.post("/v1/admin/auth/login", { email, password: PASSWORD }, false);
      for (let i = 1; i < MAX_TOTP_FAILURES; i++) {
        await browser.post("/v1/admin/auth/totp", { code: "000000" }).then((r) => {
          expect(r.status).toBe(400);
        });
      }
      const last = await browser.post("/v1/admin/auth/totp", { code: "000000" });
      expect(last.status).toBe(401);
      expect((last.body as ErrorBody).error.code).toBe("TOTP_ATTEMPTS_EXCEEDED");
      const after = await browser.get("/v1/admin/auth/session");
      expect((after.body as ErrorBody).error.code).toBe("ADMIN_SESSION_REQUIRED");
    });
  });

  describe("session", () => {
    it("returns the signed-in admin", async () => {
      const { browser, email } = await enrolledAdmin();
      const res = await browser.get("/v1/admin/auth/session").expect(200);
      expect(res.body).toEqual({
        step: "done",
        admin: { id: expect.any(String), email, name: "Test Admin" },
      });
    });

    it("refuses requests without a valid CSRF header with 403", async () => {
      const { browser } = await enrolledAdmin();
      const missing = await browser.get("/v1/admin/probe", false);
      expect(missing.status).toBe(403);
      expect((missing.body as ErrorBody).error.code).toBe("CSRF_TOKEN_INVALID");

      const wrong = await request(http())
        .post("/v1/admin/auth/logout")
        .set("Cookie", `${SESSION_COOKIE}=${browser.session}`)
        .set("X-CSRF-Token", "forged")
        .expect(403);
      expect((wrong.body as ErrorBody).error.code).toBe("CSRF_TOKEN_INVALID");
      await browser.get("/v1/admin/probe").expect(200); // still signed in
    });

    it("refuses requests without a session with 401", async () => {
      const res = await request(http()).get("/v1/admin/probe").expect(401);
      expect((res.body as ErrorBody).error.code).toBe("ADMIN_SESSION_REQUIRED");
    });

    it("expires after 12 hours idle and slides while used", async () => {
      const { browser } = await enrolledAdmin();
      const tokenHash = hashToken(browser.session!);

      // Used two minutes ago: the request moves the idle expiry to 12 h from now.
      await prisma.adminSession.update({
        where: { tokenHash },
        data: {
          lastSeenAt: new Date(Date.now() - 120_000),
          expiresAt: new Date(Date.now() + 60_000),
        },
      });
      await browser.get("/v1/admin/probe").expect(200);
      const touched = await prisma.adminSession.findUniqueOrThrow({ where: { tokenHash } });
      expect(touched.expiresAt.getTime()).toBeGreaterThan(Date.now() + IDLE_TIMEOUT_MS - 60_000);

      // Idle for longer than the timeout: the session is gone.
      await prisma.adminSession.update({
        where: { tokenHash },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      const expired = await browser.get("/v1/admin/probe");
      expect(expired.status).toBe(401);
      expect((expired.body as ErrorBody).error.code).toBe("ADMIN_SESSION_REQUIRED");
    });

    it("sign-out deletes the session on the server", async () => {
      const { browser } = await enrolledAdmin();
      const token = browser.session!;
      const csrf = browser.cookies.get(CSRF_COOKIE)!;
      const res = await browser.post("/v1/admin/auth/logout").expect(204);
      expect(String(res.headers["set-cookie"])).toMatch(new RegExp(`${SESSION_COOKIE}=;`));
      await expect(
        prisma.adminSession.findUnique({ where: { tokenHash: hashToken(token) } }),
      ).resolves.toBeNull();

      // Replaying the old cookies does not work.
      const replay = await request(http())
        .get("/v1/admin/probe")
        .set("Cookie", `${SESSION_COOKIE}=${token}`)
        .set("X-CSRF-Token", csrf)
        .expect(401);
      expect((replay.body as ErrorBody).error.code).toBe("ADMIN_SESSION_REQUIRED");
    });

    it("a disabled admin's sessions stop working", async () => {
      const { browser, email } = await enrolledAdmin();
      await prisma.admin.update({ where: { email }, data: { status: "disabled" } });
      expect((await browser.get("/v1/admin/probe")).status).toBe(401);
    });
  });
});
