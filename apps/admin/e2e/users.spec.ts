import { expect, type Page, test } from "@playwright/test";

import { signedIn } from "./mocks";

const ANA = {
  id: "0b6a4c8e-0000-4000-8000-000000000001",
  name: "Ana Anderson",
  email: "ana.handler@example.com",
  status: "active",
  invitation: {
    sentAt: "2026-10-14T09:01:00.000Z",
    expiresAt: "2026-10-21T09:01:00.000Z",
    acceptedAt: "2026-10-14T10:00:00.000Z",
  },
  lastTrainedAt: "2026-12-08T07:12:00.000Z",
  createdAt: "2026-10-14T09:01:00.000Z",
};
const BEN = {
  id: "0b6a4c8e-0000-4000-8000-000000000002",
  name: "Ben Anderson",
  email: "ben.a@example.com",
  status: "invited",
  invitation: {
    sentAt: "2099-12-04T09:00:00.000Z",
    expiresAt: "2099-12-11T09:00:00.000Z",
    acceptedAt: null,
  },
  lastTrainedAt: null,
  createdAt: "2026-12-04T09:00:00.000Z",
};
const CLARA = {
  ...BEN,
  id: "0b6a4c8e-0000-4000-8000-000000000003",
  name: "Clara Andersson",
  email: "clara@example.com",
  invitation: {
    sentAt: "2026-11-01T09:00:00.000Z",
    expiresAt: "2026-11-08T09:00:00.000Z",
    acceptedAt: null,
  },
};

function list(items: object[], total = 172) {
  return { items, nextCursor: null, matchCount: items.length, totalCount: total };
}

async function mockList(page: Page, items: object[]): Promise<string[]> {
  const queries: string[] = [];
  await page.route("**/v1/admin/users?*", (route) => {
    queries.push(new URL(route.request().url()).search);
    return route.fulfill({ json: list(items) });
  });
  return queries;
}

test.beforeEach(async ({ page }) => {
  await signedIn(page);
});

test("lists users with status, expiry and last trained date", async ({ page }) => {
  await mockList(page, [ANA, BEN, CLARA]);
  await page.goto("/users");

  await expect(page.getByRole("heading", { name: "Users", level: 1 })).toBeVisible();
  const rows = page.getByRole("row");
  await expect(rows.filter({ hasText: "Ana Anderson" })).toContainText("Active");
  await expect(rows.filter({ hasText: "Ana Anderson" })).toContainText("8 Dec 2026");
  await expect(rows.filter({ hasText: "Ben Anderson" })).toContainText("Invited expires 11 Dec");
  await expect(rows.filter({ hasText: "Ben Anderson" })).toContainText("never");
  await expect(rows.filter({ hasText: "Clara Andersson" })).toContainText("Invitation expired");
  await expect(page.getByText("172 users.")).toBeVisible();
});

test("searches by name or email and filters by status", async ({ page }) => {
  const queries = await mockList(page, [ANA]);
  await page.goto("/users");

  await page.getByRole("searchbox", { name: "Search users by name or email" }).fill("anderson");
  await expect(page.getByText("1 of 172 users matches “anderson”.")).toBeVisible();
  await page.getByRole("combobox", { name: "Status" }).selectOption("Invitation expired");
  await expect.poll(() => queries.at(-1)).toContain("status=invitation_expired");
  expect(queries.at(-1)).toContain("q=anderson");
});

test("creates a user and highlights it in the list", async ({ page }) => {
  let created = false;
  const eva = {
    ...BEN,
    id: "0b6a4c8e-0000-4000-8000-000000000009",
    name: "Eva Novak",
    email: "eva.novak@example.com",
  };
  await page.route("**/v1/admin/users?*", (route) =>
    route.fulfill({ json: list(created ? [eva, ANA] : [ANA]) }),
  );
  await page.route("**/v1/admin/users", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({
      name: "Eva Novak",
      email: "eva.novak@example.com",
    });
    created = true;
    await route.fulfill({ status: 201, json: eva });
  });
  await page.goto("/users");

  await page.getByRole("button", { name: "New user" }).click();
  const dialog = page.getByRole("dialog", { name: "New user" });
  await expect(dialog).toContainText("The link is valid for 7 days.");
  await dialog.getByLabel("Name").fill("Eva Novak");
  await dialog.getByLabel("Email").fill("eva.novak@example.com");
  await dialog.getByRole("button", { name: "Create and send invitation" }).click();

  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("row", { name: /Eva Novak/ })).toHaveClass(/hl/);
});

test("explains an email that is already used", async ({ page }) => {
  await mockList(page, [ANA]);
  await page.route("**/v1/admin/users", (route) =>
    route.fulfill({
      status: 409,
      json: { error: { code: "EMAIL_ALREADY_USED", message: "exists" } },
    }),
  );
  await page.goto("/users");

  await page.getByRole("button", { name: "New user" }).click();
  const dialog = page.getByRole("dialog", { name: "New user" });
  await dialog.getByLabel("Name").fill("Ana");
  await dialog.getByLabel("Email").fill("ANA.handler@example.com");
  await dialog.getByRole("button", { name: "Create and send invitation" }).click();

  await expect(dialog.getByRole("alert")).toHaveText("A user with this email already exists.");
});

test("resends an expired invitation from the user page", async ({ page }) => {
  const resent = {
    ...CLARA,
    invitation: {
      sentAt: "2099-12-10T09:00:00.000Z",
      expiresAt: "2099-12-17T09:00:00.000Z",
      acceptedAt: null,
    },
  };
  let current: object = CLARA;
  await page.route(`**/v1/admin/users/${CLARA.id}`, (route) => route.fulfill({ json: current }));
  await page.route(`**/v1/admin/users/${CLARA.id}/invitation`, (route) => {
    current = resent;
    return route.fulfill({ status: 201, json: resent });
  });
  await page.goto(`/users/${CLARA.id}`);

  await expect(page.getByRole("heading", { name: /Clara Andersson/, level: 1 })).toContainText(
    "Invitation expired",
  );
  await expect(page.getByText("Expired 8 Nov 2026")).toBeVisible();
  await page.getByRole("button", { name: "Resend" }).click();

  await expect(page.getByRole("status")).toContainText("A new invitation was sent.");
  await expect(page.getByText("Sent 10 Dec 2099, expires 17 Dec")).toBeVisible();
});
