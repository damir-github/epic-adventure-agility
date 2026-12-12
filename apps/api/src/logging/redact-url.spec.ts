import { describe, expect, it } from "@jest/globals";

import { redactUrl } from "./logging.module.js";

describe("redactUrl", () => {
  it("hides invitation tokens", () => {
    expect(redactUrl("/v1/auth/invitations/abc_DEF-123")).toBe("/v1/auth/invitations/[redacted]");
    expect(redactUrl("/v1/auth/invitations/abc/accept?x=1")).toBe(
      "/v1/auth/invitations/[redacted]/accept?x=1",
    );
  });

  it("hides tokens of account page URLs (Referer header)", () => {
    expect(redactUrl("https://account.test/invite/abc")).toBe(
      "https://account.test/invite/[redacted]",
    );
    expect(redactUrl("http://localhost:5173/account/reset/abc")).toBe(
      "http://localhost:5173/account/reset/[redacted]",
    );
  });

  it("leaves other URLs alone", () => {
    expect(redactUrl("/v1/admin/users?q=ana")).toBe("/v1/admin/users?q=ana");
  });
});
