import { defineConfig } from "prisma/config";

import { loadEnvFile } from "./src/config/load-env.js";

loadEnvFile();

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // Empty during `prisma generate` without an .env; migrate commands need it set.
    url: process.env.DATABASE_URL ?? "",
  },
});
