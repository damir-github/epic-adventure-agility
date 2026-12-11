import argon2 from "argon2";

/** argon2id with the library defaults (64 MiB, 3 passes, 4 lanes): TS §14. */
const OPTIONS = { type: argon2.argon2id } as const;

export const MIN_PASSWORD_LENGTH = 10;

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
