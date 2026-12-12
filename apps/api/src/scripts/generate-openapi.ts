// Writes the OpenAPI contract to packages/api-contract/openapi.json: `pnpm contract:generate`.
// Runs from dist/ because decorator metadata needs tsc.
import "reflect-metadata";

import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { generateOpenApiDocument } from "../openapi.js";

const target = fileURLToPath(
  new URL("../../../../packages/api-contract/openapi.json", import.meta.url),
);

const document = await generateOpenApiDocument();
await writeFile(target, `${JSON.stringify(document, null, 2)}\n`);
process.stdout.write(`OpenAPI contract written to ${target}\n`);
