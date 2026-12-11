import { Secret, TOTP } from "otpauth";

/** RFC 6238 parameters every authenticator app supports (TS §6.4). */
const PERIOD_S = 30;
const DIGITS = 6;
/** Accept the previous, current and next code (±1 step) for clock drift. */
const WINDOW = 1;

export const TOTP_ISSUER = "Epic Adventure Agility Admin";

export function generateTotpSecret(): string {
  return new Secret({ size: 20 }).base32;
}

function totp(secret: string, label = ""): TOTP {
  return new TOTP({
    issuer: TOTP_ISSUER,
    label,
    algorithm: "SHA1",
    digits: DIGITS,
    period: PERIOD_S,
    secret: Secret.fromBase32(secret),
  });
}

/** The `otpauth://` URI shown as a QR code at enrolment. */
export function totpUri(secret: string, accountEmail: string): string {
  return totp(secret, accountEmail).toString();
}

/**
 * Checks a code at `now` with ±1 step and returns its time step, or `undefined` if wrong.
 * The caller rejects steps that are not newer than the last accepted one (no replay).
 */
export function verifyTotp(secret: string, code: string, now: number): number | undefined {
  if (!/^\d{6}$/.test(code)) return undefined;
  const delta = totp(secret).validate({ token: code, timestamp: now, window: WINDOW });
  if (delta === null) return undefined;
  return Math.floor(now / 1000 / PERIOD_S) + delta;
}

/** The code at a given time; for tests and the seed script's checks. */
export function totpCodeAt(secret: string, timestamp: number): string {
  return totp(secret).generate({ timestamp });
}

/** Groups a base32 secret in blocks of four for manual entry (`JBSW Y3DP …`). */
export function formatSecret(secret: string): string {
  return secret.replace(/(.{4})(?=.)/g, "$1 ");
}
