import { describe, expect, it } from "@jest/globals";

import { ConfigError, loadConfig } from "./config.js";

const valid = {
  NODE_ENV: "test",
  PORT: "3000",
  LOG_LEVEL: "info",
  DATABASE_URL: "postgresql://eaa:eaa@localhost:5432/eaa",
  REDIS_URL: "redis://localhost:6379",
  MIN_APP_VERSION: "1.0.0",
};

describe("loadConfig", () => {
  it("returns typed values for a valid environment", () => {
    const config = loadConfig(valid);
    expect(config.port).toBe(3000);
    expect(config.minAppVersion).toBe("1.0.0");
  });

  it("names every missing or invalid variable in one error", () => {
    const { DATABASE_URL: _omit, ...missingDb } = valid;
    let error: unknown;
    try {
      loadConfig({ ...missingDb, PORT: "not-a-port", MIN_APP_VERSION: "latest" });
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(ConfigError);
    const message = (error as ConfigError).message;
    expect(message).toContain("DATABASE_URL is missing");
    expect(message).toContain("PORT");
    expect(message).toContain("MIN_APP_VERSION must be a version like 1.2.3");
  });
});
