import assert from "node:assert/strict";
import { test } from "node:test";

import { createApiClient, type HealthReport } from "./index.js";

function stubFetch(status: number, body: unknown): { fetch: typeof fetch; requests: Request[] } {
  const requests: Request[] = [];
  const fetch = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    requests.push(new Request(input, init));
    return Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    );
  };
  return { fetch, requests };
}

void test("GET /v1/health returns the typed report and sends X-App-Version", async () => {
  const report: HealthReport = { status: "ok", checks: { database: "up", redis: "up" } };
  const stub = stubFetch(200, report);
  const api = createApiClient({ baseUrl: "http://api.test/", appVersion: "1.2.0", ...stub });

  const { data, error } = await api.GET("/v1/health");

  assert.deepEqual(data, report);
  assert.equal(error, undefined);
  assert.equal(stub.requests[0]?.url, "http://api.test/v1/health");
  assert.equal(stub.requests[0]?.headers.get("X-App-Version"), "1.2.0");
});

void test("error responses come back as the typed error body", async () => {
  const body = { error: { code: "UPGRADE_REQUIRED", message: "Update", details: {} } };
  const stub = stubFetch(426, body);
  const api = createApiClient({ baseUrl: "http://api.test", ...stub });

  const { data, error, response } = await api.GET("/v1/health");

  assert.equal(data, undefined);
  assert.equal(response.status, 426);
  // A 503 also counts as an error and carries a HealthReport, hence the narrowing.
  assert.ok(error && "error" in error);
  assert.equal(error.error.code, "UPGRADE_REQUIRED");
  assert.equal(stub.requests[0]?.headers.has("X-App-Version"), false);
});
