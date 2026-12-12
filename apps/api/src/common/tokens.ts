import { createHash, randomBytes } from "node:crypto";

/** A new random token (32 bytes, base64url) for sessions and email links. */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

/** SHA-256 of a token, hex: the only form in which tokens are stored (TS §6.1, §6.4). */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
