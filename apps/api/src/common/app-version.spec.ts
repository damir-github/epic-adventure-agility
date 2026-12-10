import { describe, expect, it } from "@jest/globals";

import { compareVersions, parseVersion } from "./app-version.js";

describe("parseVersion", () => {
  it.each([
    ["1.2.3", [1, 2, 3]],
    ["1.2", [1, 2, 0]],
    ["10.0.1-beta.2", [10, 0, 1]],
    [" 2.0.0+45 ", [2, 0, 0]],
  ])("parses %p", (input, expected) => {
    expect(parseVersion(input)).toEqual(expected);
  });

  it.each(["", "1", "v1.2.3", "1.x.3", "1.2.3.4", "abc"])("rejects %p", (input) => {
    expect(parseVersion(input)).toBeUndefined();
  });
});

describe("compareVersions", () => {
  const v = (s: string) => parseVersion(s)!;

  it("orders numerically, not as text", () => {
    expect(compareVersions(v("1.10.0"), v("1.9.0"))).toBeGreaterThan(0);
    expect(compareVersions(v("1.2.3"), v("1.2.4"))).toBeLessThan(0);
    expect(compareVersions(v("2.0"), v("2.0.0"))).toBe(0);
  });
});
