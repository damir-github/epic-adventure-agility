import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";

import { createApp } from "../src/app.js";
import type { ErrorBody } from "../src/common/errors.js";
import { testConfig } from "./test-config.js";

// Needs the local stack (`pnpm stack:up`) and applied migrations.
describe("API (integration)", () => {
  let app: INestApplication;
  const http = (): App => app.getHttpServer() as App;

  beforeAll(async () => {
    app = await createApp(testConfig());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /v1/health reports database and Redis up", async () => {
    const res = await request(http()).get("/v1/health").expect(200);
    expect(res.body).toEqual({ status: "ok", checks: { database: "up", redis: "up" } });
  });

  it("returns a request ID header, reusing a valid incoming one", async () => {
    const fresh = await request(http()).get("/v1/health");
    expect(fresh.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);

    const reused = await request(http()).get("/v1/health").set("X-Request-Id", "abc-123");
    expect(reused.headers["x-request-id"]).toBe("abc-123");
  });

  it("answers an unknown route with the standard error format", async () => {
    const res = await request(http()).get("/v1/does-not-exist").expect(404);
    expect(res.body).toEqual({
      error: { code: "NOT_FOUND", message: "Cannot GET /v1/does-not-exist" },
    });
  });

  it("answers 426 UPGRADE_REQUIRED below the minimum app version", async () => {
    const res = await request(http()).get("/v1/health").set("X-App-Version", "1.1.9").expect(426);
    expect(res.body).toEqual({
      error: {
        code: "UPGRADE_REQUIRED",
        message: "This app version is no longer supported. Please update the app.",
        details: { minVersion: "1.2.0" },
      },
    });
  });

  it("accepts the minimum app version and newer", async () => {
    await request(http()).get("/v1/health").set("X-App-Version", "1.2.0").expect(200);
    await request(http()).get("/v1/health").set("X-App-Version", "1.10.0").expect(200);
  });

  it("rejects a malformed app version", async () => {
    const res = await request(http()).get("/v1/health").set("X-App-Version", "latest").expect(400);
    expect((res.body as ErrorBody).error.code).toBe("INVALID_APP_VERSION");
  });
});
