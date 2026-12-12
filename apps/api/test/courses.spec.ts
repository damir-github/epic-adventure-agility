import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";

import { totpCodeAt } from "../src/admin-auth/totp.js";
import { createApp } from "../src/app.js";
import type { ErrorBody } from "../src/common/errors.js";
import { hashPassword } from "../src/common/passwords.js";
import type { CourseDetail, CourseList, SectionSummary } from "../src/content/courses.dto.js";
import { PrismaService } from "../src/database/prisma.service.js";
import { Browser } from "./browser.js";
import { testConfig } from "./test-config.js";

const ADMIN_PASSWORD = "correct horse battery";
/** A 1 × 1 PNG. */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

function errorCode(res: request.Response): string {
  return (res.body as ErrorBody).error.code;
}

// Needs the local stack (`pnpm stack:up`): PostgreSQL, Redis and RustFS; migrations applied.
describe("Admin courses and sections (integration)", () => {
  const config = testConfig();
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Browser;
  const http = (): App => app.getHttpServer() as App;
  const marker = `t${randomUUID().slice(0, 8)}`;
  const adminEmail = `admin-${randomUUID()}@test.example`;

  async function createCourse(title = `${marker} course`): Promise<CourseDetail> {
    const res = await admin.post("/v1/admin/courses", { title }).expect(201);
    return res.body as CourseDetail;
  }

  async function createSection(courseId: string, title: string): Promise<SectionSummary> {
    const res = await admin.post(`/v1/admin/courses/${courseId}/sections`, { title }).expect(201);
    return res.body as SectionSummary;
  }

  async function addExercise(courseId: string, sectionId: string, title: string, draft = false) {
    return prisma.exercise.create({
      data: {
        courseId,
        sectionId,
        title,
        defaultReps: 5,
        status: draft ? "draft" : "published",
      },
    });
  }

  async function getCourse(id: string): Promise<CourseDetail> {
    return (await admin.get(`/v1/admin/courses/${id}`).expect(200)).body as CourseDetail;
  }

  async function listedIds(): Promise<string[]> {
    const res = await admin.get("/v1/admin/courses").expect(200);
    return (res.body as CourseList).items.map((c) => c.id);
  }

  beforeAll(async () => {
    app = await createApp(config);
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.admin.create({
      data: {
        email: adminEmail,
        name: "Test Admin",
        passwordHash: await hashPassword(ADMIN_PASSWORD),
      },
    });
    admin = new Browser(http);
    await admin
      .post("/v1/admin/auth/login", { email: adminEmail, password: ADMIN_PASSWORD }, false)
      .expect(200);
    const enrolment = await admin.post("/v1/admin/auth/totp/enrolment").expect(200);
    const secret = (enrolment.body as { secret: string }).secret.replaceAll(" ", "");
    await admin
      .post("/v1/admin/auth/totp/enrolment/confirm", { code: totpCodeAt(secret, Date.now()) })
      .expect(200);
  });

  afterAll(async () => {
    const courses = { title: { startsWith: marker } };
    await prisma.exercise.deleteMany({ where: { course: courses } });
    await prisma.section.deleteMany({ where: { course: courses } });
    await prisma.course.deleteMany({ where: courses });
    await prisma.admin.deleteMany({ where: { email: adminEmail } });
    await app.close();
  });

  it("needs a verified admin session", async () => {
    await request(http()).get("/v1/admin/courses").expect(401);
  });

  it("creates a draft course at the end, edits it and switches its status", async () => {
    const course = await createCourse();
    expect(course).toMatchObject({
      title: `${marker} course`,
      description: "",
      status: "draft",
      coverImageUrl: null,
      sectionCount: 0,
      exerciseCount: 0,
      sections: [],
    });
    expect((await listedIds()).at(-1)).toBe(course.id);

    const edited = await admin
      .patch(`/v1/admin/courses/${course.id}`, {
        title: `  ${marker} renamed `,
        description: "New",
      })
      .expect(200);
    expect(edited.body).toMatchObject({ title: `${marker} renamed`, description: "New" });
    await admin.patch(`/v1/admin/courses/${course.id}`, { title: "" }).expect(400);

    const published = await admin.post(`/v1/admin/courses/${course.id}/publish`).expect(200);
    expect((published.body as CourseDetail).status).toBe("published");
    const draft = await admin.post(`/v1/admin/courses/${course.id}/unpublish`).expect(200);
    expect((draft.body as CourseDetail).status).toBe("draft");
  });

  it("manages sections, counts exercises and reorders sections and exercises", async () => {
    const course = await createCourse();
    const a = await createSection(course.id, "Collection");
    const b = await createSection(course.id, "Grids");
    const ex1 = await addExercise(course.id, a.id, "Wrap left");
    const ex2 = await addExercise(course.id, a.id, "Wrap right", true);
    const ex3 = await addExercise(course.id, a.id, "Tight turn");
    await addExercise(course.id, b.id, "Bounce grid", true);

    const renamed = await admin
      .patch(`/v1/admin/sections/${b.id}`, { title: "Grid work" })
      .expect(200);
    expect(renamed.body).toEqual({ id: b.id, title: "Grid work" });

    const detail = await getCourse(course.id);
    expect(detail).toMatchObject({ sectionCount: 2, exerciseCount: 4, draftExerciseCount: 2 });
    expect(detail.sections.map((s) => s.title)).toEqual(["Collection", "Grid work"]);
    expect(detail.sections[0]!.exercises.map((e) => e.title)).toEqual([
      "Wrap left",
      "Wrap right",
      "Tight turn",
    ]);

    const sections = await admin
      .post(`/v1/admin/courses/${course.id}/sections/reorder`, { ids: [b.id, a.id] })
      .expect(200);
    expect((sections.body as CourseDetail).sections.map((s) => s.id)).toEqual([b.id, a.id]);

    const exercises = await admin
      .post(`/v1/admin/sections/${a.id}/exercises/reorder`, { ids: [ex3.id, ex1.id, ex2.id] })
      .expect(200);
    expect((exercises.body as CourseDetail).sections[1]!.exercises.map((e) => e.title)).toEqual([
      "Tight turn",
      "Wrap left",
      "Wrap right",
    ]);
    // The saved order is what the next load returns.
    expect((await getCourse(course.id)).sections[1]!.exercises.map((e) => e.id)).toEqual([
      ex3.id,
      ex1.id,
      ex2.id,
    ]);

    // An exercise of another section is not part of this list.
    const other = await admin
      .post(`/v1/admin/sections/${b.id}/exercises/reorder`, { ids: [ex1.id] })
      .expect(409);
    expect(errorCode(other)).toBe("ORDER_OUTDATED");
  });

  it("deletes a section with its exercises (soft delete)", async () => {
    const course = await createCourse();
    const a = await createSection(course.id, "Keep");
    const b = await createSection(course.id, "Remove");
    await addExercise(course.id, a.id, "Stays");
    const gone = await addExercise(course.id, b.id, "Goes");

    await admin.delete(`/v1/admin/sections/${b.id}`).expect(204);
    const detail = await getCourse(course.id);
    expect(detail.sections.map((s) => s.title)).toEqual(["Keep"]);
    expect(detail).toMatchObject({ sectionCount: 1, exerciseCount: 1 });
    expect(
      (await prisma.exercise.findUniqueOrThrow({ where: { id: gone.id } })).deletedAt,
    ).not.toBeNull();
    expect(errorCode(await admin.delete(`/v1/admin/sections/${b.id}`).expect(404))).toBe(
      "SECTION_NOT_FOUND",
    );
  });

  it("deletes a course (soft delete): it leaves the list", async () => {
    const course = await createCourse();
    await admin.delete(`/v1/admin/courses/${course.id}`).expect(204);
    expect(await listedIds()).not.toContain(course.id);
    expect(errorCode(await admin.get(`/v1/admin/courses/${course.id}`).expect(404))).toBe(
      "COURSE_NOT_FOUND",
    );
    const row = await prisma.course.findUniqueOrThrow({ where: { id: course.id } });
    expect(row.deletedAt).not.toBeNull();
  });

  it("reorders courses without touching others or their update time", async () => {
    const [a, b, c] = [await createCourse(), await createCourse(), await createCourse()];
    const before = await prisma.course.findUniqueOrThrow({ where: { id: a.id } });

    await admin.post("/v1/admin/courses/reorder", { ids: [c.id, a.id, b.id] }).expect(200);
    const ours = (await listedIds()).filter((id) => [a.id, b.id, c.id].includes(id));
    expect(ours).toEqual([c.id, a.id, b.id]);
    const after = await prisma.course.findUniqueOrThrow({ where: { id: a.id } });
    expect(after.updatedAt).toEqual(before.updatedAt);

    await admin.delete(`/v1/admin/courses/${b.id}`).expect(204);
    const outdated = await admin
      .post("/v1/admin/courses/reorder", { ids: [a.id, b.id, c.id] })
      .expect(409);
    expect(errorCode(outdated)).toBe("ORDER_OUTDATED");
    await admin.post("/v1/admin/courses/reorder", { ids: [a.id, a.id] }).expect(400);
  });

  it("stores the cover image in private storage and replaces or removes it", async () => {
    const course = await createCourse();
    const first = await admin
      .upload("put", `/v1/admin/courses/${course.id}/cover`, "file", PNG, "cover.png")
      .expect(200);
    const firstUrl = (first.body as CourseDetail).coverImageUrl!;
    expect(firstUrl).toContain(`/${config.storage.privateBucket}/courses/${course.id}/cover-`);
    const image = await fetch(firstUrl);
    expect(image.status).toBe(200);
    expect(Buffer.from(await image.arrayBuffer())).toEqual(PNG);
    // Not readable without the signature.
    expect((await fetch(firstUrl.split("?")[0]!)).status).toBe(403);

    const second = await admin
      .upload("put", `/v1/admin/courses/${course.id}/cover`, "file", PNG, "again.png")
      .expect(200);
    const secondUrl = (second.body as CourseDetail).coverImageUrl!;
    expect(secondUrl.split("?")[0]).not.toBe(firstUrl.split("?")[0]);
    expect((await fetch(firstUrl)).status).toBe(404);

    const text = await admin
      .upload("put", `/v1/admin/courses/${course.id}/cover`, "file", Buffer.from("hello"), "a.png")
      .expect(415);
    expect(errorCode(text)).toBe("COVER_TYPE_UNSUPPORTED");
    const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
    const tooLarge = await admin
      .upload("put", `/v1/admin/courses/${course.id}/cover`, "file", big, "big.png")
      .expect(413);
    expect(errorCode(tooLarge)).toBe("PAYLOAD_TOO_LARGE");

    const removed = await admin.delete(`/v1/admin/courses/${course.id}/cover`).expect(200);
    expect((removed.body as CourseDetail).coverImageUrl).toBeNull();
    expect((await fetch(secondUrl)).status).toBe(404);
  });
});
