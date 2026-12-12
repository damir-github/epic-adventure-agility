import { expect, type Page, type Request, test } from "@playwright/test";

import { signedIn } from "./mocks";

const id = (n: number) => `5c0e0000-0000-4000-8000-00000000000${n}`;

function course(n: number, title: string, extra: object = {}) {
  return {
    id: id(n),
    title,
    description: `${title} description`,
    status: "published",
    coverImageUrl: null,
    sectionCount: 2,
    exerciseCount: 5,
    draftExerciseCount: 0,
    updatedAt: "2026-12-03T10:00:00.000Z",
    ...extra,
  };
}

const JUMPING = course(1, "Jumping Foundations", { draftExerciseCount: 2 });
const HANDLING = course(2, "Handling on the Run");
const PUPPY = course(3, "Puppy Foundations", { status: "draft", sectionCount: 1 });

const exercise = (n: number, title: string, extra: object = {}) => ({
  id: `e0000000-0000-4000-8000-00000000000${n}`,
  title,
  level: "basic",
  status: "published",
  skillCategory: "Collection",
  equipment: ["Jump", "Wing"],
  ...extra,
});

const DETAIL = {
  ...JUMPING,
  sections: [
    {
      id: "a0000000-0000-4000-8000-000000000001",
      title: "Collection",
      exercises: [
        exercise(1, "Wrap left"),
        exercise(2, "Wrap right"),
        exercise(3, "Tight turn", { level: "advanced", status: "draft" }),
      ],
    },
    { id: "a0000000-0000-4000-8000-000000000002", title: "Grids", exercises: [] },
  ],
};

/** Mocks the list and records every other request to the courses API. */
async function mockCourses(page: Page, items = [JUMPING, HANDLING, PUPPY]) {
  const calls: Request[] = [];
  await page.route("**/v1/admin/courses", (route) =>
    route.request().method() === "GET"
      ? route.fulfill({ json: { items } })
      : (calls.push(route.request()),
        route.fulfill({
          status: 201,
          json: { ...DETAIL, ...course(9, "New course"), sections: [] },
        })),
  );
  await page.route("**/v1/admin/courses/reorder", (route) => {
    calls.push(route.request());
    const ids = (route.request().postDataJSON() as { ids: string[] }).ids;
    return route.fulfill({ json: { items: ids.map((i) => items.find((c) => c.id === i)) } });
  });
  return calls;
}

test.beforeEach(async ({ page }) => {
  await signedIn(page);
});

test("lists courses with status and counts", async ({ page }) => {
  await mockCourses(page);
  await page.goto("/courses");

  await expect(page.getByRole("heading", { name: "Courses", level: 1 })).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: "Jumping Foundations" });
  await expect(row).toContainText("Published");
  await expect(row).toContainText("5 (2 drafts)");
  await expect(row).toContainText("3 Dec 2026");
  await expect(page.getByRole("row").filter({ hasText: "Puppy Foundations" })).toContainText(
    "Draft",
  );
  await expect(page.getByText("Drag to change the order of courses in the app.")).toBeVisible();
});

test("saves the order after dragging a course or moving it with the keyboard", async ({ page }) => {
  const calls = await mockCourses(page);
  await page.goto("/courses");

  await page
    .getByRole("button", { name: /^Move Puppy Foundations/ })
    .dragTo(page.getByRole("row").filter({ hasText: "Jumping Foundations" }));
  await expect.poll(() => calls.length).toBe(1);
  expect(calls[0]!.postDataJSON()).toEqual({ ids: [PUPPY.id, JUMPING.id, HANDLING.id] });
  await expect(page.getByRole("row").nth(1)).toContainText("Puppy Foundations");

  await page.getByRole("button", { name: /^Move Puppy Foundations/ }).press("ArrowDown");
  await expect.poll(() => calls.length).toBe(2);
  expect(calls[1]!.postDataJSON()).toEqual({ ids: [JUMPING.id, PUPPY.id, HANDLING.id] });
});

test("asks before unpublishing and deleting a course", async ({ page }) => {
  await mockCourses(page);
  const changes: string[] = [];
  await page.route(`**/v1/admin/courses/${HANDLING.id}**`, (route) => {
    changes.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`);
    return route.request().method() === "DELETE"
      ? route.fulfill({ status: 204 })
      : route.fulfill({ json: { ...HANDLING, status: "draft", sections: [] } });
  });
  await page.goto("/courses");

  await page.getByRole("button", { name: "Actions for Handling on the Run" }).click();
  await page.getByRole("menuitem", { name: "Unpublish" }).click();
  const unpublish = page.getByRole("dialog", { name: "Unpublish “Handling on the Run”?" });
  await expect(unpublish).toContainText("5 exercises disappear from the app");
  await unpublish.getByRole("button", { name: "Unpublish" }).click();
  await expect(unpublish).toBeHidden();

  await page.getByRole("button", { name: "Actions for Handling on the Run" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const remove = page.getByRole("dialog", { name: "Delete “Handling on the Run”?" });
  await remove.getByRole("button", { name: "Cancel" }).click();
  expect(changes).toEqual([`POST /v1/admin/courses/${HANDLING.id}/unpublish`]);

  await page.getByRole("button", { name: "Actions for Handling on the Run" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await remove.getByRole("button", { name: "Delete course" }).click();
  await expect(remove).toBeHidden();
  expect(changes.at(-1)).toBe(`DELETE /v1/admin/courses/${HANDLING.id}`);
});

test("creates a course, refusing an unsupported cover file before upload", async ({ page }) => {
  const calls = await mockCourses(page);
  await page.route(`**/v1/admin/courses/${id(9)}`, (route) =>
    route.fulfill({ json: { ...DETAIL, ...course(9, "New course"), sections: [] } }),
  );
  await page.goto("/courses");

  await page.getByRole("button", { name: "New course" }).click();
  const dialog = page.getByRole("dialog", { name: "New course" });
  await dialog.getByLabel("Title").fill("New course");
  await dialog.locator("input[type=file]").setInputFiles({
    name: "cover.gif",
    mimeType: "image/gif",
    buffer: Buffer.from("GIF89a"),
  });
  await expect(dialog.getByRole("alert")).toHaveText("Choose a JPEG, PNG or WebP image.");
  await dialog.getByRole("button", { name: "Create course" }).click();

  await expect(page).toHaveURL(new RegExp(`/courses/${id(9)}$`));
  expect(calls.map((c) => c.method())).toEqual(["POST"]);
  expect(calls[0]!.postDataJSON()).toEqual({ title: "New course", description: "" });
  await expect(
    page.getByText("No sections yet. Add the first one with New section."),
  ).toBeVisible();
});

test("course page lists sections and exercises and saves their order", async ({ page }) => {
  const reorders: { path: string; ids: string[] }[] = [];
  await page.route(`**/v1/admin/courses/${JUMPING.id}`, (route) => route.fulfill({ json: DETAIL }));
  await page.route("**/v1/admin/**/reorder", (route) => {
    reorders.push({
      path: new URL(route.request().url()).pathname,
      ids: (route.request().postDataJSON() as { ids: string[] }).ids,
    });
    return route.fulfill({ json: DETAIL });
  });
  await page.goto(`/courses/${JUMPING.id}`);

  await expect(page.getByRole("heading", { name: "Jumping Foundations", level: 1 })).toContainText(
    "Published",
  );
  const collection = page.getByRole("region", { name: "Section 1: Collection" });
  await expect(collection).toContainText("3 exercises");
  await expect(collection.locator(".exrow").first()).toContainText("Wrap left");
  await expect(collection.locator(".exrow").first()).toContainText("Collection · Jump, Wing");
  await expect(collection.locator(".exrow").nth(2)).toContainText("AdvancedDraft");
  await expect(page.getByRole("region", { name: "Section 2: Grids" })).toContainText(
    "No exercises in this section yet.",
  );
  await expect(page.getByText("3 published, 2 drafts")).toBeVisible();

  await collection
    .getByRole("button", { name: /^Move Tight turn/ })
    .dragTo(collection.locator(".exrow").first());
  await expect.poll(() => reorders.length).toBe(1);
  expect(reorders[0]).toEqual({
    path: `/v1/admin/sections/${DETAIL.sections[0]!.id}/exercises/reorder`,
    ids: [exercise(3, "").id, exercise(1, "").id, exercise(2, "").id],
  });

  await page.getByRole("button", { name: /^Move Grids/ }).press("ArrowUp");
  await expect.poll(() => reorders.length).toBe(2);
  expect(reorders[1]).toEqual({
    path: `/v1/admin/courses/${JUMPING.id}/sections/reorder`,
    ids: [DETAIL.sections[1]!.id, DETAIL.sections[0]!.id],
  });
});

test("adds, renames and deletes sections", async ({ page }) => {
  const changes: string[] = [];
  await page.route(`**/v1/admin/courses/${JUMPING.id}`, (route) => route.fulfill({ json: DETAIL }));
  await page.route(`**/v1/admin/courses/${JUMPING.id}/sections`, (route) => {
    changes.push(`POST ${JSON.stringify(route.request().postDataJSON())}`);
    return route.fulfill({ status: 201, json: { id: id(7), title: "Turns" } });
  });
  await page.route("**/v1/admin/sections/*", (route) => {
    changes.push(`${route.request().method()} ${route.request().postData() ?? ""}`);
    return route.request().method() === "DELETE"
      ? route.fulfill({ status: 204 })
      : route.fulfill({ json: { id: DETAIL.sections[1]!.id, title: "Grid work" } });
  });
  await page.goto(`/courses/${JUMPING.id}`);

  await page.getByRole("button", { name: "New section" }).click();
  await page.getByRole("dialog", { name: "New section" }).getByLabel("Title").fill("Turns");
  await page.getByRole("button", { name: "Add section" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.getByRole("button", { name: "Actions for section Grids" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("dialog", { name: "Rename section" }).getByLabel("Title").fill("Grid work");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.getByRole("button", { name: "Actions for section Collection" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete section “Collection”?" });
  await expect(confirm).toContainText("its 3 exercises are removed");
  await confirm.getByRole("button", { name: "Delete section" }).click();
  await expect(confirm).toBeHidden();

  expect(changes).toEqual(['POST {"title":"Turns"}', 'PATCH {"title":"Grid work"}', "DELETE "]);
});
