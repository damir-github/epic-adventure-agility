import { expect, type Page, test } from "@playwright/test";

const TOKEN = "b".repeat(43);
const INFO = { email: "ana.handler@example.com", expiresAt: "2099-01-01T00:00:00.000Z" };

async function resetLink(page: Page, response: { status?: number; json: object }) {
  await page.route(`**/v1/auth/password/reset/${TOKEN}`, (route) => route.fulfill(response));
}

test("sets a new password from the reset link", async ({ page }) => {
  await resetLink(page, { json: INFO });
  let sent: unknown;
  await page.route("**/v1/auth/password/reset", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ status: 204 });
  });
  await page.goto(`/account/reset/${TOKEN}`);

  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await expect(page.getByText("Choose a new password for")).toContainText(INFO.email);
  await expect(page.getByText("This link is valid for 1 hour.")).toBeVisible();
  await page.getByLabel("New password").fill("agility weave poles");
  await page.getByLabel("Repeat password").fill("agility weave poles");
  await page.getByRole("button", { name: "Set new password" }).click();

  await expect(page.getByRole("heading", { name: "Your password is changed" })).toBeVisible();
  await expect(page.getByText("signed out on all your devices")).toBeVisible();
  expect(sent).toEqual({ token: TOKEN, password: "agility weave poles" });
});

test("explains a too common password", async ({ page }) => {
  await resetLink(page, { json: INFO });
  await page.route("**/v1/auth/password/reset", (route) =>
    route.fulfill({
      status: 400,
      json: { error: { code: "PASSWORD_TOO_COMMON", message: "common" } },
    }),
  );
  await page.goto(`/account/reset/${TOKEN}`);
  await page.getByLabel("New password").fill("qwertyuiop");
  await page.getByLabel("Repeat password").fill("qwertyuiop");
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page.getByRole("alert")).toContainText("This password is too common");
});

for (const [code, status, heading] of [
  ["RESET_LINK_EXPIRED", 410, "This link has expired"],
  ["RESET_LINK_USED", 410, "This link was already used"],
  ["RESET_LINK_INVALID", 404, "This link does not work"],
] as const) {
  test(`explains a reset link that cannot be used: ${code}`, async ({ page }) => {
    await resetLink(page, { status, json: { error: { code, message: code } } });
    await page.goto(`/account/reset/${TOKEN}`);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(page.getByLabel("New password")).toHaveCount(0);
  });
}
