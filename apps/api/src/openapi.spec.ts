import "reflect-metadata";

import { describe, expect, it } from "@jest/globals";

import { generateOpenApiDocument } from "./openapi.js";

describe("OpenAPI contract", () => {
  it("is OpenAPI 3.1 with the health endpoint and the shared error body", async () => {
    const document = await generateOpenApiDocument();

    expect(document.openapi).toBe("3.1.0");
    const health = document.paths["/v1/health"]?.get;
    expect(health?.operationId).toBe("getHealth");
    expect(Object.keys(health?.responses ?? {})).toEqual(
      expect.arrayContaining(["200", "400", "426", "503"]),
    );
    expect(document.components?.schemas).toHaveProperty("ErrorBody");
    expect(document.components?.schemas).toHaveProperty("HealthReport");
  });

  it("gives every operation an operationId (used as method names by the clients)", async () => {
    const document = await generateOpenApiDocument();
    const operations = Object.values(document.paths).flatMap((item) =>
      ["get", "put", "post", "delete", "patch"].map(
        (method) => (item as Record<string, { operationId?: string } | undefined>)[method],
      ),
    );
    for (const operation of operations.filter(Boolean)) {
      expect(operation?.operationId).toMatch(/^[a-z][A-Za-z0-9]+$/);
    }
  });
});
