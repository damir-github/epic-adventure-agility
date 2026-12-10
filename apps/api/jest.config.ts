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
  projects: [
    // Unit tests: next to the code, no external services.
    { ...shared, displayName: "unit", testMatch: ["<rootDir>/src/**/*.spec.ts"] },
    // Integration tests: need the local stack (`pnpm stack:up`) and a migrated database.
    { ...shared, displayName: "integration", testMatch: ["<rootDir>/test/**/*.spec.ts"] },
  ],
};

export default config;
