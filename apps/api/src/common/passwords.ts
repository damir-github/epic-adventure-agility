import { HttpStatus } from "@nestjs/common";
import { dictionary } from "@zxcvbn-ts/language-common";
import argon2 from "argon2";

import { AppException } from "./errors.js";

/** argon2id with the library defaults (64 MiB, 3 passes, 4 lanes): TS §14. */
const OPTIONS = { type: argon2.argon2id } as const;

export const MIN_PASSWORD_LENGTH = 10;
/** Longer passwords are refused by validation before they reach argon2. */
export const MAX_PASSWORD_LENGTH = 1024;

/** Common passwords (zxcvbn list, about 49 000), lower case; only those long enough matter. */
let commonPasswords: Set<string> | undefined;

function isCommonPassword(password: string): boolean {
  commonPasswords ??= new Set(
    dictionary["passwords-common"]
      .filter((entry) => entry.length >= MIN_PASSWORD_LENGTH)
      .map((entry) => entry.toLowerCase()),
  );
  return commonPasswords.has(password.toLowerCase());
}

export type PasswordProblem = "PASSWORD_TOO_SHORT" | "PASSWORD_TOO_COMMON";

/** Why a new password is not allowed (TS §6.1, §14), or `undefined` if it is fine. */
export function passwordProblem(password: string): PasswordProblem | undefined {
  if ([...password].length < MIN_PASSWORD_LENGTH) return "PASSWORD_TOO_SHORT";
  if (isCommonPassword(password)) return "PASSWORD_TOO_COMMON";
  return undefined;
}

/** Throws `400 PASSWORD_TOO_SHORT` / `PASSWORD_TOO_COMMON` for a new password not allowed. */
export function assertPasswordAllowed(password: string): void {
  const problem = passwordProblem(password);
  if (problem === "PASSWORD_TOO_SHORT") {
    throw new AppException(
      problem,
      `The password must have at least ${MIN_PASSWORD_LENGTH} characters.`,
      HttpStatus.BAD_REQUEST,
      { minLength: MIN_PASSWORD_LENGTH },
    );
  }
  if (problem === "PASSWORD_TOO_COMMON") {
    throw new AppException(problem, "This password is too common.", HttpStatus.BAD_REQUEST);
  }
}

/**
 * The `password_changed_at` to store for a new password: now, but at least a whole second after
 * the previous one, so the `pwd` claim (epoch seconds) of older access tokens never matches.
 */
export function nextPasswordChangedAt(previous: Date | null, now = new Date()): Date {
  if (!previous) return now;
  const minimum = (Math.floor(previous.getTime() / 1000) + 1) * 1000;
  return now.getTime() >= minimum ? now : new Date(minimum);
}

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, OPTIONS);
}

let dummyHash: Promise<string> | undefined;

/**
 * Verifies a password. With no hash (unknown account) it still verifies against a dummy hash,
 * so the response time does not reveal whether the account exists.
 */
export async function verifyPassword(hash: string | undefined, password: string): Promise<boolean> {
  if (hash === undefined) {
    dummyHash ??= hashPassword("dummy password that never matches");
    await argon2.verify(await dummyHash, password);
    return false;
  }
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}
