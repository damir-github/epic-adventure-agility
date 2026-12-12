import { generateKeyPairSync } from "node:crypto";

import { describe, expect, it } from "@jest/globals";
import { decodeJwt, decodeProtectedHeader } from "jose";

import type { AppConfig } from "../config/config.js";
import { ACCESS_TOKEN_TTL_S, AppTokens, LOGIN_TICKET_TTL_S, passwordEpoch } from "./app-tokens.js";

function tokensWith(keys = generateKeyPairSync("ed25519")): AppTokens {
  return new AppTokens({ jwtKeys: keys } as AppConfig);
}

const claims = { sub: "user-1", did: "device-1", pwd: 1_765_000_000 };

describe("AppTokens", () => {
  const tokens = tokensWith();

  it("signs an EdDSA access token with sub, did and pwd, valid 15 minutes", async () => {
    const now = Date.UTC(2026, 11, 12, 10, 0, 0);
    const { token, expiresAt } = await tokens.signAccessToken(claims, now);
    expect(decodeProtectedHeader(token)).toEqual({ alg: "EdDSA", typ: "at+jwt" });
    expect(decodeJwt(token)).toMatchObject({ ...claims, iat: now / 1000 });
    expect(expiresAt.getTime()).toBe(now + ACCESS_TOKEN_TTL_S * 1000);
    await expect(tokens.verifyAccessToken(token, now)).resolves.toEqual(claims);
  });

  it("refuses an expired access token", async () => {
    const now = Date.now();
    const { token } = await tokens.signAccessToken(claims, now);
    const later = now + (ACCESS_TOKEN_TTL_S + 1) * 1000;
    await expect(tokens.verifyAccessToken(token, later)).resolves.toBeUndefined();
  });

  it("refuses a token signed with another key or changed", async () => {
    const { token } = await tokensWith().signAccessToken(claims);
    await expect(tokens.verifyAccessToken(token)).resolves.toBeUndefined();

    const own = (await tokens.signAccessToken(claims)).token;
    const [header, , signature] = own.split(".");
    const forged = Buffer.from(JSON.stringify({ ...claims, sub: "user-2" })).toString("base64url");
    await expect(
      tokens.verifyAccessToken(`${header}.${forged}.${signature}`),
    ).resolves.toBeUndefined();
  });

  it("keeps login tickets and access tokens apart", async () => {
    const now = Date.now();
    const ticket = await tokens.signLoginTicket("user-1", now);
    expect(ticket.expiresAt.getTime()).toBe(
      Math.floor(now / 1000) * 1000 + LOGIN_TICKET_TTL_S * 1000,
    );
    await expect(tokens.verifyLoginTicket(ticket.token)).resolves.toBe("user-1");
    await expect(tokens.verifyAccessToken(ticket.token)).resolves.toBeUndefined();

    const access = await tokens.signAccessToken(claims);
    await expect(tokens.verifyLoginTicket(access.token)).resolves.toBeUndefined();
  });

  it("passwordEpoch gives whole seconds, 0 without a date", () => {
    expect(passwordEpoch(new Date(1_765_000_000_999))).toBe(1_765_000_000);
    expect(passwordEpoch(null)).toBe(0);
  });
});
