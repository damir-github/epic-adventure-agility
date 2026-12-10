import { ConfigError, loadConfig, type AppConfig } from "./config/config.js";
import { loadEnvFile } from "./config/load-env.js";

/** Loads `.env` and validates the configuration; exits with a clear message if invalid. */
export function configOrExit(): AppConfig {
  loadEnvFile();
  try {
    return loadConfig();
  } catch (error) {
    if (error instanceof ConfigError) {
      process.stderr.write(`${error.message}\n`);
      process.exit(1);
    }
    throw error;
  }
}
