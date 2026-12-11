import { describe, expect, it } from "@jest/globals";

import { formatSecret, generateTotpSecret, totpCodeAt, totpUri, verifyTotp } from "./totp.js";

describe("TOTP", () => {
  const secret = generateTotpSecret();
  const now = Date.UTC(2026, 11, 11, 12, 0, 15);
  const step = Math.floor(now / 30_000);

  it("generates a 160-bit base32 secret", () => {
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
  });

  it("accepts the current code and returns its step", () => {
    expect(verifyTotp(secret, totpCodeAt(secret, now), now)).toBe(step);
  });

  it("accepts the previous and next code (±1 step)", () => {
    expect(verifyTotp(secret, totpCodeAt(secret, now - 30_000), now)).toBe(step - 1);
    expect(verifyTotp(secret, totpCodeAt(secret, now + 30_000), now)).toBe(step + 1);
  });

  it("refuses codes two steps away, wrong codes and malformed input", () => {
    expect(verifyTotp(secret, totpCodeAt(secret, now - 60_000), now)).toBeUndefined();
    expect(verifyTotp(secret, totpCodeAt(secret, now + 60_000), now)).toBeUndefined();
    const code = totpCodeAt(secret, now);
    const wrong = code.replace(/^./, (d) => String((Number(d) + 1) % 10));
    expect(verifyTotp(secret, wrong, now)).toBeUndefined();
    expect(verifyTotp(secret, "12345", now)).toBeUndefined();
    expect(verifyTotp(secret, "abcdef", now)).toBeUndefined();
  });

  it("builds an otpauth URI with issuer and account", () => {
    const uri = totpUri(secret, "nina@example.com");
    expect(uri).toMatch(
      /^otpauth:\/\/totp\/Epic%20Adventure%20Agility%20Admin:nina%40example\.com\?/,
    );
    expect(uri).toContain(`secret=${secret}`);
    expect(uri).toContain("period=30");
    expect(uri).toContain("digits=6");
  });

  it("formats the secret in groups of four", () => {
    expect(formatSecret("JBSWY3DPEHPK3PXP")).toBe("JBSW Y3DP EHPK 3PXP");
  });
});
