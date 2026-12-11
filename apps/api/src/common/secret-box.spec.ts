import { randomBytes } from "node:crypto";

import { describe, expect, it } from "@jest/globals";

import { open, seal } from "./secret-box.js";

describe("secret box", () => {
  const key = randomBytes(32);

  it("round-trips a value and never stores it in clear", () => {
    const sealed = seal("JBSWY3DPEHPK3PXP", key);
    expect(sealed).toMatch(/^v1\./);
    expect(sealed).not.toContain("JBSWY3DPEHPK3PXP");
    expect(open(sealed, key)).toBe("JBSWY3DPEHPK3PXP");
  });

  it("uses a fresh IV every time", () => {
    expect(seal("same", key)).not.toBe(seal("same", key));
  });

  it("refuses a wrong key or a tampered value", () => {
    const sealed = seal("secret", key);
    expect(() => open(sealed, randomBytes(32))).toThrow();
    const parts = sealed.split(".");
    parts[3] = Buffer.from("other").toString("base64url");
    expect(() => open(parts.join("."), key)).toThrow();
  });
});
