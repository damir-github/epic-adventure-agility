import { expect, test } from "@playwright/test";

import { signedIn } from "./mocks";

// Admin pages need a signed-in admin; the session endpoint is mocked as signed in.
test.beforeEach(async ({ page }) => {
  await signedIn(page);
});

test("dashboard shows the navigation and the API health from the generated client", async ({
  page,
}) => {
  await page.route("**/v1/health", (route) =>
    route.fulfill({ json: { status: "ok", checks: { database: "up", redis: "up" } } }),
  );

  await page.goto("/");

  await expect(page).toHaveURL(/\/dashboard$/);
  const nav = page.getByRole("navigation", { name: "Main" });
  for (const label of ["Dashboard", "Courses", "Users", "Feedback", "Admins and legal"]) {
    await expect(nav.getByRole("link", { name: label })).toBeVisible();
  }
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await expect(page.getByTestId("health-status")).toContainText("All systems up");
});

test("dashboard reports a dependency that is down", async ({ page }) => {
  await page.route("**/v1/health", (route) =>
    route.fulfill({
      status: 503,
      json: { status: "error", checks: { database: "up", redis: "down" } },
    }),
  );

  await page.goto("/dashboard");

  await expect(page.getByTestId("health-status")).toContainText("Down: Redis.");
});

test("navigation opens a page inside the admin layout", async ({ page }) => {
  await page.route("**/v1/health", (route) => route.abort());
  await page.goto("/dashboard");

  await page.getByRole("link", { name: "Courses" }).click();

  await expect(page).toHaveURL(/\/courses$/);
  await expect(page.getByRole("heading", { name: "Courses", level: 1 })).toBeVisible();
});

test("account pages render without the admin layout", async ({ page }) => {
  for (const [path, heading] of [
    ["/account/set-password", "Set your password"],
    ["/account/reset-password", "Reset your password"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  }
});
