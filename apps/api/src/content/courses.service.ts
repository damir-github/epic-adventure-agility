import { randomUUID } from "node:crypto";

import { HttpStatus, Injectable, Logger } from "@nestjs/common";

import { AppException } from "../common/errors.js";
import { PrismaService } from "../database/prisma.service.js";
import { type Course, Prisma } from "../generated/prisma/client.js";
import { StorageService } from "../storage/storage.service.js";
import type {
  CourseDetail,
  CourseList,
  CourseSummary,
  CreateCourseRequest,
  SectionSummary,
  UpdateCourseRequest,
} from "./courses.dto.js";
import { reorder } from "./reorder.js";

/** Order of content everywhere: `sort_order`, ties by age. */
const ORDER = [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }] as const;

/** Exercises that count: not deleted, in a section that is not deleted. */
const LIVE_EXERCISE = { deletedAt: null, section: { deletedAt: null } } as const;

const COVER_TYPES = [
  { type: "image/jpeg", ext: "jpg", magic: (b: Buffer) => b.subarray(0, 3).equals(JPEG) },
  { type: "image/png", ext: "png", magic: (b: Buffer) => b.subarray(0, 8).equals(PNG) },
  {
    type: "image/webp",
    ext: "webp",
    magic: (b: Buffer) =>
      b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP",
  },
];
const JPEG = Buffer.from([0xff, 0xd8, 0xff]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** An uploaded file as the upload interceptor (multer, memory storage) passes it. */
export interface UploadedFile {
  buffer: Buffer;
}

/** Tables whose rows are reordered by dragging. */
type OrderedTable = "courses" | "sections" | "exercises";

/** Admin side of courses and sections (TS §4.2, §5.3; FR-ADM-CONT-01, 03). */
@Injectable()
export class CoursesService {
  private readonly logger = new Logger(CoursesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async list(): Promise<CourseList> {
    const courses = await this.prisma.course.findMany({
      where: { deletedAt: null },
      orderBy: [...ORDER],
    });
    const ids = courses.map((c) => c.id);
    const [sections, exercises] = await Promise.all([
      this.prisma.section.groupBy({
        by: ["courseId"],
        where: { courseId: { in: ids }, deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.exercise.groupBy({
        by: ["courseId", "status"],
        where: { courseId: { in: ids }, ...LIVE_EXERCISE },
        _count: { _all: true },
      }),
    ]);
    const items = await Promise.all(
      courses.map((course) =>
        this.toSummary(course, {
          sections: sections.find((s) => s.courseId === course.id)?._count._all ?? 0,
          exercises: exercises
            .filter((e) => e.courseId === course.id)
            .reduce((n, e) => n + e._count._all, 0),
          drafts:
            exercises.find((e) => e.courseId === course.id && e.status === "draft")?._count._all ??
            0,
        }),
      ),
    );
    return { items };
  }

  async get(id: string): Promise<CourseDetail> {
    const course = await this.prisma.course.findFirst({
      where: { id, deletedAt: null },
      include: {
        sections: {
          where: { deletedAt: null },
          orderBy: [...ORDER],
          include: {
            exercises: {
              where: { deletedAt: null },
              orderBy: [...ORDER],
              include: {
                skillCategory: true,
                equipment: { include: { equipment: true } },
              },
            },
          },
        },
      },
    });
    if (!course) throw courseNotFound();
    const all = course.sections.flatMap((s) => s.exercises);
    const summary = await this.toSummary(course, {
      sections: course.sections.length,
      exercises: all.length,
      drafts: all.filter((e) => e.status === "draft").length,
    });
    return {
      ...summary,
      sections: course.sections.map((section) => ({
        id: section.id,
        title: section.title,
        exercises: section.exercises.map((exercise) => ({
          id: exercise.id,
          title: exercise.title,
          level: exercise.level,
          status: exercise.status,
          skillCategory: exercise.skillCategory?.name ?? null,
          equipment: exercise.equipment
            .map((e) => e.equipment)
            .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
            .map((e) => e.name),
        })),
      })),
    };
  }

  /** New courses are drafts and go to the end of the list. */
  async create(body: CreateCourseRequest): Promise<CourseDetail> {
    const course = await this.prisma.$transaction(async (tx) => {
      const last = await tx.course.aggregate({
        where: { deletedAt: null },
        _max: { sortOrder: true },
      });
      return tx.course.create({
        data: {
          title: body.title,
          description: body.description ?? "",
          sortOrder: (last._max.sortOrder ?? -1) + 1,
        },
      });
    });
    this.logger.log({ courseId: course.id }, "Course created");
    return this.get(course.id);
  }

  async update(id: string, body: UpdateCourseRequest): Promise<CourseDetail> {
    await this.findCourse(id);
    await this.prisma.course.update({
      where: { id },
      data: {
        ...(body.title !== undefined && { title: body.title }),
        ...(body.description !== undefined && { description: body.description }),
      },
    });
    return this.get(id);
  }

  async setStatus(id: string, status: "draft" | "published"): Promise<CourseDetail> {
    const course = await this.findCourse(id);
    if (course.status !== status) {
      await this.prisma.course.update({ where: { id }, data: { status } });
      this.logger.log({ courseId: id, status }, "Course status changed");
    }
    return this.get(id);
  }

  /**
   * Soft-deletes the course: it leaves the admin lists and the app; workouts and sessions keep
   * their references (TS §4.2).
   */
  async delete(id: string): Promise<void> {
    await this.findCourse(id);
    await this.prisma.course.update({ where: { id }, data: { deletedAt: new Date() } });
    this.logger.log({ courseId: id }, "Course deleted");
  }

  async reorderCourses(ids: string[]): Promise<CourseList> {
    await this.applyOrder("courses", Prisma.sql`deleted_at IS NULL`, ids);
    return this.list();
  }

  /** Stores a JPEG, PNG or WebP image as the course cover; the previous one is removed. */
  async setCover(id: string, file: UploadedFile | undefined): Promise<CourseDetail> {
    const course = await this.findCourse(id);
    if (!file) {
      throw new AppException(
        "COVER_MISSING",
        "Send the image in the `file` field.",
        HttpStatus.BAD_REQUEST,
      );
    }
    const type = COVER_TYPES.find((t) => t.magic(file.buffer));
    if (!type) {
      throw new AppException(
        "COVER_TYPE_UNSUPPORTED",
        "The cover must be a JPEG, PNG or WebP image.",
        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
      );
    }
    const key = `courses/${id}/cover-${randomUUID()}.${type.ext}`;
    await this.storage.putPrivate(key, file.buffer, type.type);
    await this.prisma.course.update({ where: { id }, data: { coverImageKey: key } });
    await this.removeObject(course.coverImageKey);
    return this.get(id);
  }

  async removeCover(id: string): Promise<CourseDetail> {
    const course = await this.findCourse(id);
    if (course.coverImageKey) {
      await this.prisma.course.update({ where: { id }, data: { coverImageKey: null } });
      await this.removeObject(course.coverImageKey);
    }
    return this.get(id);
  }

  /** New sections go to the end of the course. */
  async createSection(courseId: string, title: string): Promise<SectionSummary> {
    await this.findCourse(courseId);
    const section = await this.prisma.$transaction(async (tx) => {
      const last = await tx.section.aggregate({
        where: { courseId, deletedAt: null },
        _max: { sortOrder: true },
      });
      return tx.section.create({
        data: { courseId, title, sortOrder: (last._max.sortOrder ?? -1) + 1 },
      });
    });
    await this.touchCourse(courseId);
    return { id: section.id, title: section.title };
  }

  async renameSection(id: string, title: string): Promise<SectionSummary> {
    const section = await this.findSection(id);
    await this.prisma.section.update({ where: { id }, data: { title } });
    await this.touchCourse(section.courseId);
    return { id, title };
  }

  /** Soft-deletes the section and its exercises. */
  async deleteSection(id: string): Promise<void> {
    const section = await this.findSection(id);
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.exercise.updateMany({
        where: { sectionId: id, deletedAt: null },
        data: { deletedAt: now },
      }),
      this.prisma.section.update({ where: { id }, data: { deletedAt: now } }),
      this.prisma.course.update({ where: { id: section.courseId }, data: { updatedAt: now } }),
    ]);
    this.logger.log({ sectionId: id }, "Section deleted");
  }

  async reorderSections(courseId: string, ids: string[]): Promise<CourseDetail> {
    await this.findCourse(courseId);
    await this.applyOrder(
      "sections",
      Prisma.sql`course_id = ${courseId}::uuid AND deleted_at IS NULL`,
      ids,
    );
    await this.touchCourse(courseId);
    return this.get(courseId);
  }

  async reorderExercises(sectionId: string, ids: string[]): Promise<CourseDetail> {
    const section = await this.findSection(sectionId);
    await this.applyOrder(
      "exercises",
      Prisma.sql`section_id = ${sectionId}::uuid AND deleted_at IS NULL`,
      ids,
    );
    await this.touchCourse(section.courseId);
    return this.get(section.courseId);
  }

  /**
   * Saves a new order (see `reorder`) and renumbers the list 1..n. Rows are locked, so two
   * admins reordering at once are applied one after the other. Only `sort_order` changes: a
   * reorder is not an edit of the rows.
   */
  private async applyOrder(table: OrderedTable, where: Prisma.Sql, ids: string[]): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM ${Prisma.raw(`"${table}"`)} WHERE ${where}
        ORDER BY sort_order, created_at, id FOR UPDATE`;
      const order = reorder(
        rows.map((r) => r.id),
        ids,
      );
      if (!order) {
        throw new AppException(
          "ORDER_OUTDATED",
          "The list changed meanwhile (an item was deleted or moved). Reload it and try again.",
          HttpStatus.CONFLICT,
        );
      }
      await tx.$executeRaw`
        UPDATE ${Prisma.raw(`"${table}"`)} AS t SET sort_order = o.position
        FROM unnest(${order}::uuid[]) WITH ORDINALITY AS o(id, position)
        WHERE t.id = o.id AND t.sort_order <> o.position`;
    });
  }

  private async touchCourse(id: string): Promise<void> {
    await this.prisma.course.update({ where: { id }, data: { updatedAt: new Date() } });
  }

  private async findCourse(id: string): Promise<Course> {
    const course = await this.prisma.course.findFirst({ where: { id, deletedAt: null } });
    if (!course) throw courseNotFound();
    return course;
  }

  private async findSection(id: string) {
    const section = await this.prisma.section.findFirst({
      where: { id, deletedAt: null, course: { deletedAt: null } },
    });
    if (!section) {
      throw new AppException("SECTION_NOT_FOUND", "No section with this ID.", HttpStatus.NOT_FOUND);
    }
    return section;
  }

  /** Best effort: a leftover object only costs storage. */
  private async removeObject(key: string | null): Promise<void> {
    if (!key) return;
    try {
      await this.storage.deletePrivate(key);
    } catch (error) {
      this.logger.warn({ key, err: error }, "Could not delete a stored object");
    }
  }

  private async toSummary(
    course: Course,
    counts: { sections: number; exercises: number; drafts: number },
  ): Promise<CourseSummary> {
    return {
      id: course.id,
      title: course.title,
      description: course.description,
      status: course.status,
      coverImageUrl: course.coverImageKey
        ? await this.storage.signedReadUrl(course.coverImageKey)
        : null,
      sectionCount: counts.sections,
      exerciseCount: counts.exercises,
      draftExerciseCount: counts.drafts,
      updatedAt: course.updatedAt.toISOString(),
    };
  }
}

function courseNotFound(): AppException {
  return new AppException("COURSE_NOT_FOUND", "No course with this ID.", HttpStatus.NOT_FOUND);
}
