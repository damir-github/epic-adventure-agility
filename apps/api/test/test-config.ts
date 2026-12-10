import { type AppConfig, loadConfig } from "../src/config/config.js";
import { loadEnvFile } from "../src/config/load-env.js";

/** Configuration for integration tests: the local `.env` plus test overrides. */
export function testConfig(overrides: Record<string, string> = {}): AppConfig {
  loadEnvFile();
  return loadConfig({
    ...process.env,
    NODE_ENV: "test",
    LOG_LEVEL: "silent",
    MIN_APP_VERSION: "1.2.0",
    ...overrides,
  });
}
