import { expect, type Page, test } from "@playwright/test";

const TOKEN = "a".repeat(43);
const INFO = {
  name: "Ana Anderson",
  email: "ana.handler@example.com",
  expiresAt: "2099-01-01T00:00:00.000Z",
};

async function invitation(page: Page, response: { status?: number; json: object }) {
  await page.route(`**/v1/auth/invitations/${TOKEN}`, (route) => route.fulfill(response));
}

test("sets the password and shows the store links", async ({ page }) => {
  await invitation(page, { json: INFO });
  let sent: unknown;
  await page.route(`**/v1/auth/invitations/${TOKEN}/accept`, (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ status: 204 });
  });
  await page.goto(`/account/invite/${TOKEN}`);

  await expect(page.getByRole("heading", { name: "Set your password" })).toBeVisible();
  await expect(page.getByText("Welcome, Ana. Choose a password for")).toContainText(INFO.email);
  await expect(page.getByText("This invitation link is valid for 7 days.")).toBeVisible();
  await page.getByLabel("New password").fill("agility weave poles");
  await page.getByLabel("Repeat password").fill("agility weave poles");
  await page.getByRole("button", { name: "Set password and continue" }).click();

  await expect(page.getByRole("heading", { name: "Your password is set" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Download on the App Store" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Get it on Google Play" })).toBeVisible();
  expect(sent).toEqual({ password: "agility weave poles" });
});

test("checks length and repetition before sending, and explains a common password", async ({
  page,
}) => {
  await invitation(page, { json: INFO });
  await page.route(`**/v1/auth/invitations/${TOKEN}/accept`, (route) =>
    route.fulfill({
      status: 400,
      json: { error: { code: "PASSWORD_TOO_COMMON", message: "common" } },
    }),
  );
  await page.goto(`/account/invite/${TOKEN}`);
  const submit = page.getByRole("button", { name: "Set password and continue" });

  await page.getByLabel("New password").fill("short");
  await submit.click();
  await expect(page.getByRole("alert")).toHaveText(
    "The password must have at least 10 characters.",
  );

  await page.getByLabel("New password").fill("qwertyuiop");
  await page.getByLabel("Repeat password").fill("qwertyuiop!");
  await submit.click();
  await expect(page.getByRole("alert")).toHaveText("The passwords do not match.");

  await page.getByLabel("Repeat password").fill("qwertyuiop");
  await submit.click();
  await expect(page.getByRole("alert")).toContainText("This password is too common");
});

for (const [code, status, heading] of [
  ["INVITATION_EXPIRED", 410, "This link has expired"],
  ["INVITATION_USED", 410, "Your password is already set"],
  ["INVITATION_REPLACED", 410, "This link was replaced"],
  ["INVITATION_INVALID", 404, "This link does not work"],
] as const) {
  test(`explains a link that cannot be used: ${code}`, async ({ page }) => {
    await invitation(page, { status, json: { error: { code, message: code } } });
    await page.goto(`/account/invite/${TOKEN}`);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(page.getByLabel("New password")).toHaveCount(0);
  });
}
