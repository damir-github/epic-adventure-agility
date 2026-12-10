import assert from "node:assert/strict";
import { test } from "node:test";

import { apiPath } from "./index.js";

void test("apiPath prefixes the API version", () => {
  assert.equal(apiPath("health"), "/v1/health");
  assert.equal(apiPath("/health"), "/v1/health");
});
