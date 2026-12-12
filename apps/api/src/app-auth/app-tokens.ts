import { Injectable } from "@nestjs/common";
import { jwtVerify, SignJWT } from "jose";

import { AppConfig } from "../config/config.js";

/** Lifetime of an access token (TS §6.2). */
export const ACCESS_TOKEN_TTL_S = 15 * 60;
/** Lifetime of the login ticket of a `409 DEVICE_LIMIT_REACHED` (TS §6.3). */
export const LOGIN_TICKET_TTL_S = 10 * 60;

/**
 * JWT types (`typ` header) keep the two kinds of token apart: a login ticket is never accepted
 * as an access token, and the other way round.
 */
const ACCESS_TYP = "at+jwt";
const TICKET_TYP = "login-ticket+jwt";
const ALG = "EdDSA";

export interface AccessClaims {
  /** User ID. */
  sub: string;
  /** Device ID. */
  did: string;
  /** `password_changed_at` of the user at sign-in, in epoch seconds (TS §6.2). */
  pwd: number;
}

export interface SignedToken {
  token: string;
  expiresAt: Date;
}

/** Epoch seconds of `password_changed_at`, the `pwd` claim. */
export function passwordEpoch(passwordChangedAt: Date | null): number {
  return passwordChangedAt ? Math.floor(passwordChangedAt.getTime() / 1000) : 0;
}

/** Signs and verifies the app's EdDSA JWTs: access tokens and login tickets (TS §6.2, §6.3). */
@Injectable()
export class AppTokens {
  constructor(private readonly config: AppConfig) {}

  signAccessToken(claims: AccessClaims, now = Date.now()): Promise<SignedToken> {
    return this.sign(
      ACCESS_TYP,
      claims.sub,
      { did: claims.did, pwd: claims.pwd },
      ACCESS_TOKEN_TTL_S,
      now,
    );
  }

  /** The claims of a valid access token, or `undefined` (bad signature, expired, wrong type). */
  async verifyAccessToken(token: string, now = Date.now()): Promise<AccessClaims | undefined> {
    const payload = await this.verify(token, ACCESS_TYP, now);
    if (!payload) return undefined;
    const { sub, did, pwd } = payload;
    if (typeof sub !== "string" || typeof did !== "string" || typeof pwd !== "number") {
      return undefined;
    }
    return { sub, did, pwd };
  }

  /** A short-lived ticket that only lets the user list and sign out devices (TS §6.3). */
  signLoginTicket(userId: string, now = Date.now()): Promise<SignedToken> {
    return this.sign(TICKET_TYP, userId, {}, LOGIN_TICKET_TTL_S, now);
  }

  /** The user ID of a valid login ticket, or `undefined`. */
  async verifyLoginTicket(token: string, now = Date.now()): Promise<string | undefined> {
    const payload = await this.verify(token, TICKET_TYP, now);
    return typeof payload?.sub === "string" ? payload.sub : undefined;
  }

  private async sign(
    typ: string,
    subject: string,
    claims: Record<string, unknown>,
    ttlSeconds: number,
    now: number,
  ): Promise<SignedToken> {
    const issuedAt = Math.floor(now / 1000);
    const expiresAt = issuedAt + ttlSeconds;
    const token = await new SignJWT(claims)
      .setProtectedHeader({ alg: ALG, typ })
      .setSubject(subject)
      .setIssuedAt(issuedAt)
      .setExpirationTime(expiresAt)
      .sign(this.config.jwtKeys.privateKey);
    return { token, expiresAt: new Date(expiresAt * 1000) };
  }

  private async verify(token: string, typ: string, now: number) {
    try {
      const { payload } = await jwtVerify(token, this.config.jwtKeys.publicKey, {
        algorithms: [ALG],
        typ,
        currentDate: new Date(now),
        requiredClaims: ["sub", "exp"],
      });
      return payload;
    } catch {
      return undefined;
    }
  }
}
