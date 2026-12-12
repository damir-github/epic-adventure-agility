import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";

import { PrismaService } from "../src/database/prisma.service.js";
import { testConfig } from "./test-config.js";

// Needs the local stack (`pnpm stack:up`) and a migrated database. Checks the rules the database
// enforces on content (M2-01, TS §4.2); the admin API (M2-02 on) relies on them.
describe("Content data model (integration)", () => {
  const prisma = new PrismaService(testConfig());
  const marker = `t${randomUUID().slice(0, 8)}`;
  const courseIds: string[] = [];
  const genericIds: string[] = [];
  const blockItemIds: string[] = [];

  async function createCourse() {
    const course = await prisma.course.create({ data: { title: `${marker} course` } });
    courseIds.push(course.id);
    const section = await prisma.section.create({
      data: { courseId: course.id, title: `${marker} section` },
    });
    return { courseId: course.id, sectionId: section.id };
  }

  async function createExercise(courseId: string, sectionId: string) {
    return prisma.exercise.create({
      data: { courseId, sectionId, title: `${marker} exercise`, defaultReps: 5 },
    });
  }

  async function createGeneric() {
    const exercise = await prisma.exercise.create({
      data: { title: `${marker} generic`, defaultDurationS: 60 },
    });
    genericIds.push(exercise.id);
    return exercise;
  }

  /** Runs a raw statement and returns the PostgreSQL error message, or null if it succeeded. */
  async function dbError(sql: string, ...values: unknown[]): Promise<string | null> {
    try {
      await prisma.$executeRawUnsafe(sql, ...values);
      return null;
    } catch (error) {
      return String(error);
    }
  }

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.blockItem.deleteMany({ where: { id: { in: blockItemIds } } });
    await prisma.exercise.deleteMany({
      where: { OR: [{ courseId: { in: courseIds } }, { id: { in: genericIds } }] },
    });
    await prisma.section.deleteMany({ where: { courseId: { in: courseIds } } });
    await prisma.course.deleteMany({ where: { id: { in: courseIds } } });
    await prisma.$disconnect();
  });

  it("has exactly one warm-up and one cool-down block, which cannot be deleted", async () => {
    const blocks = await prisma.block.findMany({ orderBy: { kind: "asc" } });
    expect(blocks.map((b) => b.kind)).toEqual(["warmup", "cooldown"]);
    expect(
      await dbError(`INSERT INTO blocks (id, kind, updated_at)
      VALUES (gen_random_uuid(), 'warmup', now())`),
    ).toMatch(/blocks_kind_key/);
    expect(await dbError(`DELETE FROM blocks WHERE kind = 'cooldown'`)).toMatch(
      /cannot be deleted/,
    );
  });

  it("requires course and section together, and the section of the same course", async () => {
    const a = await createCourse();
    const b = await createCourse();
    const insert = `INSERT INTO exercises (id, course_id, section_id, title, default_reps, updated_at)
      VALUES (gen_random_uuid(), $1::uuid, $2::uuid, 'x', 5, now())`;
    expect(await dbError(insert, a.courseId, null)).toMatch(/exercises_generic_check/);
    expect(await dbError(insert, null, a.sectionId)).toMatch(/exercises_generic_check/);
    expect(await dbError(insert, a.courseId, b.sectionId)).toMatch(
      /exercises_section_id_course_id_fkey/,
    );
    expect(await dbError(insert, a.courseId, a.sectionId)).toBeNull();
    expect(await dbError(insert, null, null)).toBeNull();
    await prisma.exercise.deleteMany({ where: { courseId: null, title: "x" } });
  });

  it("requires exactly one of repetitions and duration", async () => {
    const { courseId, sectionId } = await createCourse();
    const insert = `INSERT INTO exercises (id, course_id, section_id, title, default_reps,
      default_duration_s, updated_at) VALUES (gen_random_uuid(), $1::uuid, $2::uuid, 'x', $3, $4,
      now())`;
    expect(await dbError(insert, courseId, sectionId, null, null)).toMatch(
      /exercises_reps_or_duration_check/,
    );
    expect(await dbError(insert, courseId, sectionId, 5, 60)).toMatch(
      /exercises_reps_or_duration_check/,
    );
    expect(await dbError(insert, courseId, sectionId, 0, null)).toMatch(/exercises_numbers_check/);
    expect(await dbError(insert, courseId, sectionId, null, 60)).toBeNull();
  });

  it("allows prerequisites only within the same course, never the exercise itself", async () => {
    const a = await createCourse();
    const b = await createCourse();
    const first = await createExercise(a.courseId, a.sectionId);
    const second = await createExercise(a.courseId, a.sectionId);
    const other = await createExercise(b.courseId, b.sectionId);
    const generic = await createGeneric();
    const insert = `INSERT INTO exercise_prerequisites (exercise_id, prerequisite_id)
      VALUES ($1::uuid, $2::uuid)`;

    expect(await dbError(insert, second.id, other.id)).toMatch(/same course/);
    expect(await dbError(insert, second.id, generic.id)).toMatch(/same course/);
    expect(await dbError(insert, generic.id, generic.id)).toMatch(/same course/);
    expect(await dbError(insert, first.id, first.id)).toMatch(/not_self_check/);
    expect(await dbError(insert, second.id, first.id)).toBeNull();

    // An exercise never moves to another course, so a prerequisite can't end up in one.
    expect(
      await dbError(
        `UPDATE exercises SET course_id = $1::uuid, section_id = $2::uuid
        WHERE id = $3::uuid`,
        b.courseId,
        b.sectionId,
        first.id,
      ),
    ).toMatch(/cannot change/);
  });

  it("allows only generic exercises in blocks, with exactly one of reps and duration", async () => {
    const { courseId, sectionId } = await createCourse();
    const courseExercise = await createExercise(courseId, sectionId);
    const generic = await createGeneric();
    const warmup = await prisma.block.findUniqueOrThrow({ where: { kind: "warmup" } });
    const insert = `INSERT INTO block_items (id, block_id, exercise_id, reps, duration_s,
      updated_at) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, now())`;

    expect(await dbError(insert, randomUUID(), warmup.id, courseExercise.id, 5, null)).toMatch(
      /generic exercises/,
    );
    expect(await dbError(insert, randomUUID(), warmup.id, generic.id, 5, 30)).toMatch(
      /block_items_reps_or_duration_check/,
    );
    const id = randomUUID();
    expect(await dbError(insert, id, warmup.id, generic.id, null, 30)).toBeNull();
    blockItemIds.push(id);
    // A generic exercise used in a block can't be hard-deleted (it is soft-deleted instead).
    expect(await dbError(`DELETE FROM exercises WHERE id = $1::uuid`, generic.id)).toMatch(
      /block_items_exercise_id_fkey/,
    );
  });

  it("soft-deletes courses and exercises", async () => {
    const { courseId, sectionId } = await createCourse();
    const exercise = await createExercise(courseId, sectionId);
    const now = new Date();
    await prisma.exercise.update({ where: { id: exercise.id }, data: { deletedAt: now } });
    await prisma.course.update({ where: { id: courseId }, data: { deletedAt: now } });
    // Rows stay (sessions and workouts reference them); a hard delete is refused while in use.
    expect(
      (await prisma.exercise.findUniqueOrThrow({ where: { id: exercise.id } })).deletedAt,
    ).toEqual(now);
    expect(await dbError(`DELETE FROM courses WHERE id = $1::uuid`, courseId)).toMatch(/fkey/);
  });
});
