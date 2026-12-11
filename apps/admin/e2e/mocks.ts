import type { Page } from "@playwright/test";

export const ADMIN = {
  id: "4f0c1d1e-0000-4000-8000-000000000001",
  email: "nina@example.com",
  name: "Nina Gregl",
};

/** Mocks `GET /v1/admin/auth/session` for an admin at the given sign-in step. */
export async function sessionAt(page: Page, step: "enrol" | "totp" | "done" | null): Promise<void> {
  await page.route("**/v1/admin/auth/session", (route) =>
    step === null
      ? route.fulfill({
          status: 401,
          json: { error: { code: "ADMIN_SESSION_REQUIRED", message: "Sign in." } },
        })
      : route.fulfill({ json: { step, admin: ADMIN } }),
  );
}

export function signedIn(page: Page): Promise<void> {
  return sessionAt(page, "done");
}
