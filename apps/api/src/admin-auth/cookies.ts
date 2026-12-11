import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import type { Request, Response } from "express";

/** Session cookie: HttpOnly, only sent to the admin API (TS §6.4). */
export const SESSION_COOKIE = "eaa_admin_session";
/** CSRF cookie: readable by the admin web app, which echoes it in `X-CSRF-Token`. */
export const CSRF_COOKIE = "eaa_admin_csrf";
export const CSRF_HEADER = "x-csrf-token";

const SESSION_COOKIE_PATH = "/v1/admin";

/** A new random session token (32 bytes, base64url). Only its SHA-256 hash is stored. */
export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * The CSRF token is derived from the session token (signed double submit), so it needs no
 * storage and a token from another session never matches.
 */
export function csrfTokenFor(sessionToken: string): string {
  return createHmac("sha256", sessionToken).update("admin-csrf").digest("base64url");
}

export function csrfMatches(sessionToken: string, header: string | undefined): boolean {
  if (!header) return false;
  const expected = Buffer.from(csrfTokenFor(sessionToken));
  const actual = Buffer.from(header);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/**
 * Sets both cookies. Session cookies (no Max-Age): the server enforces the idle timeout.
 * `Secure` also works on http://localhost, which browsers treat as a secure origin.
 */
export function setSessionCookies(res: Response, token: string): void {
  const common = { secure: true, sameSite: "strict", path: "/" } as const;
  res.cookie(SESSION_COOKIE, token, { ...common, httpOnly: true, path: SESSION_COOKIE_PATH });
  res.cookie(CSRF_COOKIE, csrfTokenFor(token), common);
}

export function clearSessionCookies(res: Response): void {
  const common = { secure: true, sameSite: "strict" } as const;
  res.clearCookie(SESSION_COOKIE, { ...common, httpOnly: true, path: SESSION_COOKIE_PATH });
  res.clearCookie(CSRF_COOKIE, { ...common, path: "/" });
}

/** Reads one cookie from the request without a cookie-parser middleware. */
export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const pair of header.split(";")) {
    const index = pair.indexOf("=");
    if (index < 0) continue;
    if (pair.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(pair.slice(index + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}
