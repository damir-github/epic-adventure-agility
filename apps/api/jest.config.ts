import type { Config } from "jest";

// The API is an ES module (NestJS 12 is ESM-only), so Jest runs in ESM mode
// (`node --experimental-vm-modules`, see package.json) and ts-jest emits ESM.
const shared: Config = {
  testEnvironment: "node",
  extensionsToTreatAsEsm: [".ts"],
  moduleNameMapper: { "^(\\.{1,2}/.*)\\.js$": "$1" },
  transform: { "^.+\\.ts$": ["ts-jest", { useESM: true, tsconfig: "tsconfig.json" }] },
};

const config: Config = {
  // Integration suites run in parallel, each starting the app and hashing passwords (argon2id,
  // 64 MiB), so hooks need more than Jest's 5 s default on a busy machine. (A global option:
  // Jest ignores it inside a project.)
  testTimeout: 30_000,
  projects: [
    // Unit tests: next to the code, no external services.
    { ...shared, displayName: "unit", testMatch: ["<rootDir>/src/**/*.spec.ts"] },
    // Integration tests: need the local stack (`pnpm stack:up`) and a migrated database.
    {
      ...shared,
      displayName: "integration",
      testMatch: ["<rootDir>/test/**/*.spec.ts"],
      testPathIgnorePatterns: ["/node_modules/", "<rootDir>/test/serial/"],
    },
    // Integration tests that change state every other suite sees (e.g. publishing terms gates
    // every user): `pnpm test` runs them on their own, after the others.
    { ...shared, displayName: "serial", testMatch: ["<rootDir>/test/serial/**/*.spec.ts"] },
  ],
};

export default config;
