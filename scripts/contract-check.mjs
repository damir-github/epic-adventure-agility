// Fails when the committed API contract is out of date: `pnpm contract:check` (used by CI).
// Regenerates openapi.json and the TypeScript client, then checks that git sees no change.
import { execSync } from "node:child_process";

const CONTRACT_DIR = "packages/api-contract";

execSync("pnpm contract:generate", { stdio: "inherit" });

const changes = execSync(`git status --porcelain -- ${CONTRACT_DIR}`, { encoding: "utf8" }).trim();
if (changes) {
  process.stderr.write(
    `\nThe API contract is out of date. Changed files:\n${changes}\n\n` +
      `Run "pnpm contract:generate" and commit the result.\n`,
  );
  execSync(`git --no-pager diff --stat -- ${CONTRACT_DIR}`, { stdio: "inherit" });
  process.exit(1);
}
process.stdout.write("API contract is up to date.\n");
