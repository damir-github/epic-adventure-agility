import { type AppConfig, loadConfig } from "../src/config/config.js";
import { loadEnvFile } from "../src/config/load-env.js";

/** Fixed test key, so a developer `.env` without the key still runs the tests. */
const TEST_TOTP_ENC_KEY = Buffer.alloc(32, 1).toString("base64");

/** Configuration for integration tests: the local `.env` plus test overrides. */
export function testConfig(overrides: Record<string, string> = {}): AppConfig {
  loadEnvFile();
  return loadConfig({
    ...process.env,
    NODE_ENV: "test",
    LOG_LEVEL: "silent",
    MIN_APP_VERSION: "1.2.0",
    ADMIN_TOTP_ENC_KEY: TEST_TOTP_ENC_KEY,
    ...overrides,
  });
}
