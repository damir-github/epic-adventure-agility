import { expect, test } from "@playwright/test";

import { ADMIN, sessionAt } from "./mocks";

// The admin sign-in pages (FR-ADM-AUTH-01) against a mocked API.
test.beforeEach(async ({ page }) => {
  await page.route("**/v1/health", (route) =>
    route.fulfill({ json: { status: "ok", checks: { database: "up", redis: "up" } } }),
  );
});

test("a signed-out admin is sent to the sign-in page", async ({ page }) => {
  await sessionAt(page, null);
  await page.goto("/courses");

  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
});

test("wrong email or password shows one generic error", async ({ page }) => {
  await sessionAt(page, null);
  await page.route("**/v1/admin/auth/login", (route) =>
    route.fulfill({
      status: 401,
      json: {
        error: { code: "INVALID_CREDENTIALS", message: "Email or password is not correct." },
      },
    }),
  );
  await page.goto("/sign-in");

  await page.getByLabel("Email").fill("nina@example.com");
  await page.getByLabel("Password").fill("wrong password");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("alert")).toHaveText("Email or password is not correct.");
});

test("password, then the two-factor code, opens the dashboard", async ({ page }) => {
  await sessionAt(page, null);
  let loginBody: unknown;
  await page.route("**/v1/admin/auth/login", async (route) => {
    loginBody = route.request().postDataJSON();
    await route.fulfill({ json: { step: "totp", admin: ADMIN } });
  });
  let csrfHeader: string | null = null;
  let attempts = 0;
  await page.route("**/v1/admin/auth/totp", async (route) => {
    csrfHeader = await route.request().headerValue("x-csrf-token");
    attempts++;
    await (attempts === 1
      ? route.fulfill({
          status: 400,
          json: {
            error: { code: "INVALID_TOTP_CODE", message: "No.", details: { attemptsLeft: 4 } },
          },
        })
      : route.fulfill({ json: { step: "done", admin: ADMIN } }));
  });
  await page
    .context()
    .addCookies([{ name: "eaa_admin_csrf", value: "csrf-token", url: "http://localhost:5174" }]);

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Password").fill("correct horse battery");
  await page.getByRole("button", { name: "Continue" }).click();
  expect(loginBody).toEqual({ email: ADMIN.email, password: "correct horse battery" });

  await expect(page.getByRole("heading", { name: "Two-factor code" })).toBeVisible();
  const signIn = page.getByRole("button", { name: "Sign in" });
  await expect(signIn).toBeDisabled();
  await page.getByLabel("6-digit code").fill("000000");
  await signIn.click();
  await expect(page.getByRole("alert")).toHaveText("The code is not correct. 4 attempts left.");

  await page.getByLabel("6-digit code").fill("482193");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  expect(csrfHeader).toBe("csrf-token");
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await expect(page.getByText(ADMIN.name)).toBeVisible();
});

test("the first sign-in sets up two-factor authentication with a QR code", async ({ page }) => {
  await sessionAt(page, "enrol");
  await page.route("**/v1/admin/auth/totp/enrolment", (route) =>
    route.fulfill({
      json: {
        secret: "JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP",
        otpauthUri: "otpauth://totp/x",
        // 1 × 1 transparent PNG.
        qrCode:
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
      },
    }),
  );
  let confirmed: unknown;
  await page.route("**/v1/admin/auth/totp/enrolment/confirm", async (route) => {
    confirmed = route.request().postDataJSON();
    await route.fulfill({ json: { step: "done", admin: ADMIN } });
  });

  await page.goto("/dashboard");

  await expect(page).toHaveURL(/\/setup-2fa$/);
  await expect(
    page.getByRole("heading", { name: "Set up two-factor authentication" }),
  ).toBeVisible();
  await expect(page.getByAltText("QR code for your authenticator app")).toBeVisible();
  await expect(page.getByTestId("totp-secret")).toHaveText(
    "JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP",
  );

  await page.getByLabel("6-digit code").fill("309517");
  await page.getByRole("button", { name: "Verify and continue" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  expect(confirmed).toEqual({ code: "309517" });
});

test("sign-out ends the session and returns to the sign-in page", async ({ page }) => {
  await sessionAt(page, "done");
  let loggedOut = false;
  await page.route("**/v1/admin/auth/logout", async (route) => {
    loggedOut = true;
    await route.fulfill({ status: 204 });
  });
  await page.goto("/dashboard");

  await page.getByRole("button", { name: "Sign out" }).click();

  await expect(page).toHaveURL(/\/sign-in$/);
  expect(loggedOut).toBe(true);
  await expect(page.getByLabel("Email")).toBeVisible();
});
