import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import type { INestApplication, INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import request from "supertest";
import type { App } from "supertest/types.js";

import { totpCodeAt } from "../src/admin-auth/totp.js";
import type {
  AuthTokens,
  DeviceLimitErrorBody,
  DeviceList,
  DeviceRegistration,
} from "../src/app-auth/app-auth.dto.js";
import { createApp } from "../src/app.js";
import type { ErrorBody } from "../src/common/errors.js";
import { hashPassword } from "../src/common/passwords.js";
import { PrismaService } from "../src/database/prisma.service.js";
import type { Me } from "../src/me/me.dto.js";
import type { UserSummary } from "../src/users/users.dto.js";
import { WorkerModule } from "../src/worker.module.js";
import { Browser } from "./browser.js";
import { waitForMail } from "./mailpit.js";
import { testConfig } from "./test-config.js";

const ADMIN_PASSWORD = "correct horse battery";
const PASSWORD = "agility weave poles 12";
const INVITED_SUBJECT = "You're invited to Epic Adventure Agility";

function errorCode(res: request.Response): string {
  return (res.body as ErrorBody).error.code;
}

function device(model: string): DeviceRegistration {
  return {
    installId: randomUUID(),
    platform: "ios",
    model,
    osVersion: "18.1",
    appVersion: "1.2.0",
  };
}

// M1 exit check (implementation plan M1-09): the whole account path through the HTTP API only.
// Needs the local stack (`pnpm stack:up`): PostgreSQL, Redis and Mailpit; migrations applied.
describe("M1 exit check: full account path (integration)", () => {
  const config = testConfig();
  let app: INestApplication;
  let worker: INestApplicationContext;
  let prisma: PrismaService;
  let admin: Browser;
  const http = (): App => app.getHttpServer() as App;
  const email = `t${randomUUID().slice(0, 8)}-path@test.example`;
  const adminEmail = `admin-${randomUUID()}@test.example`;

  const login = (registration: DeviceRegistration) =>
    request(http())
      .post("/v1/auth/login")
      .send({ email, password: PASSWORD, device: registration });
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    app = await createApp(config);
    await app.init();
    // The worker sends the invitation email.
    worker = await NestFactory.createApplicationContext(WorkerModule.forRoot(config), {
      logger: false,
    });
    await worker.init();
    prisma = app.get(PrismaService);

    // The only shortcut: the first admin is created like `admin:create` does.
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
    await prisma.user.deleteMany({ where: { email } });
    await prisma.admin.deleteMany({ where: { email: adminEmail } });
    await worker.close();
    await app.close();
  });

  it("create user → invitation → set password → 3 devices → 4th refused → sign one out → 4th signs in → block → all requests fail", async () => {
    // 1. The admin creates the user; the invitation email arrives.
    const created = await admin.post("/v1/admin/users", { name: "Path Tester", email }).expect(201);
    const user = created.body as UserSummary;
    expect(user.status).toBe("invited");
    await login(device("iPhone 15")).expect(401); // no password yet

    const mail = await waitForMail(email, INVITED_SUBJECT);
    const token = new RegExp(`${config.accountUrl}/invite/([\\w-]+)`).exec(mail.Text)?.[1];
    expect(token).toBeDefined();

    // 2. The user sets a password on the invitation page.
    await request(http()).get(`/v1/auth/invitations/${token}`).expect(200);
    await request(http())
      .post(`/v1/auth/invitations/${token}/accept`)
      .send({ password: PASSWORD })
      .expect(204);
    expect(
      ((await admin.get(`/v1/admin/users/${user.id}`).expect(200)).body as UserSummary).status,
    ).toBe("active");

    // 3. Sign in on 3 devices; accept any current terms, as the app does on start.
    const signedIn: AuthTokens[] = [];
    for (const model of ["iPhone 15", "iPad Air", "iPhone 12"]) {
      signedIn.push((await login(device(model)).expect(200)).body as AuthTokens);
    }
    const me = (
      await request(http()).get("/v1/me").set(bearer(signedIn[0]!.accessToken)).expect(200)
    ).body as Me;
    expect(me.devices.items).toHaveLength(3);
    if (me.pendingTerms.length > 0) {
      await request(http())
        .post("/v1/me/terms/accept")
        .set(bearer(signedIn[0]!.accessToken))
        .send({ versionIds: me.pendingTerms.map((t) => t.id) })
        .expect(204);
    }

    // 4. The 4th device is refused, with the devices and a login ticket.
    const fourth = device("Pixel 9");
    const refused = await login(fourth).expect(409);
    expect(errorCode(refused)).toBe("DEVICE_LIMIT_REACHED");
    const details = (refused.body as DeviceLimitErrorBody).error.details;
    expect(details.devices).toHaveLength(3);

    // 5. With the ticket, the user signs one device out from the 4th phone.
    const ticket = bearer(details.loginTicket);
    const listed = (await request(http()).get("/v1/devices").set(ticket).expect(200))
      .body as DeviceList;
    expect(listed.items).toHaveLength(3);
    const leaving = signedIn[1]!;
    await request(http()).delete(`/v1/devices/${leaving.deviceId}`).set(ticket).expect(204);
    expect(
      errorCode(
        await request(http()).get("/v1/devices").set(bearer(leaving.accessToken)).expect(401),
      ),
    ).toBe("DEVICE_SIGNED_OUT");

    // 6. The 4th device signs in.
    const phone = (await login(fourth).expect(200)).body as AuthTokens;
    const active = [signedIn[0]!, signedIn[2]!, phone];
    for (const tokens of active) {
      await request(http()).get("/v1/me").set(bearer(tokens.accessToken)).expect(200);
    }

    // 7. The admin blocks the user: every request of every device fails at once.
    await admin.post(`/v1/admin/users/${user.id}/block`).expect(200);
    for (const tokens of active) {
      for (const path of ["/v1/me", "/v1/devices"]) {
        const res = await request(http()).get(path).set(bearer(tokens.accessToken)).expect(401);
        expect(errorCode(res)).toBe("ACCOUNT_BLOCKED");
      }
      await request(http())
        .post("/v1/auth/refresh")
        .send({ refreshToken: tokens.refreshToken })
        .expect(401);
    }
    expect(errorCode(await login(device("Galaxy S24")).expect(403))).toBe("ACCOUNT_BLOCKED");
  });
});
