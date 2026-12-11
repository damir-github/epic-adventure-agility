import { describe, expect, it } from "vitest";

import { summarizeHealth } from "./health";

describe("summarizeHealth", () => {
  it("is ok when every check is up", () => {
    const summary = summarizeHealth({ status: "ok", checks: { database: "up", redis: "up" } });
    expect(summary.tone).toBe("ok");
  });

  it("names the checks that are down", () => {
    const summary = summarizeHealth({ status: "error", checks: { database: "down", redis: "up" } });
    expect(summary).toEqual({ tone: "warn", label: "Degraded", detail: "Down: Database." });
  });

  it("reports an API that did not answer", () => {
    expect(summarizeHealth(undefined).tone).toBe("fail");
  });
});
