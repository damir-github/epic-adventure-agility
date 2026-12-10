import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

/**
 * Loads the first `.env` found: `$ENV_FILE`, `./.env`, then the repository root `.env`
 * (two levels up, as `pnpm --filter` runs scripts in `apps/api`). Variables already set in the
 * environment win, so real environments never need an `.env` file.
 */
export function loadEnvFile(
  cwd: string = process.cwd(),
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  const candidates = [env.ENV_FILE, resolve(cwd, ".env"), resolve(cwd, "../../.env")];
  const file = candidates.find((path): path is string => !!path && existsSync(path));
  if (!file) return undefined;

  for (const [key, value] of Object.entries(parseEnv(readFileSync(file, "utf8")))) {
    env[key] ??= value;
  }
  return file;
}
