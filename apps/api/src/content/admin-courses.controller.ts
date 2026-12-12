import {
  Body,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiUnsupportedMediaTypeResponse,
} from "@nestjs/swagger";

import { AdminController } from "../admin-auth/admin-session.guard.js";
import { ErrorBody } from "../common/errors.js";
import {
  COVER_MAX_BYTES,
  CourseDetail,
  CourseList,
  CreateCourseRequest,
  ReorderRequest,
  SectionRequest,
  SectionSummary,
  UpdateCourseRequest,
} from "./courses.dto.js";
import { CoursesService, type UploadedFile as UploadedImage } from "./courses.service.js";

const COURSE_NOT_FOUND = { type: ErrorBody, description: "`COURSE_NOT_FOUND` (or deleted)." };
const SECTION_NOT_FOUND = { type: ErrorBody, description: "`SECTION_NOT_FOUND` (or deleted)." };
const ORDER_OUTDATED = {
  type: ErrorBody,
  description: "`ORDER_OUTDATED`: an item is no longer in the list (deleted meanwhile).",
};

@AdminController("courses", "admin-content")
export class AdminCoursesController {
  constructor(private readonly courses: CoursesService) {}

  @Get()
  @ApiOperation({ operationId: "listCourses", summary: "Courses in the order of the app" })
  @ApiOkResponse({ type: CourseList })
  list(): Promise<CourseList> {
    return this.courses.list();
  }

  @Post()
  @ApiOperation({ operationId: "createCourse", summary: "Create a draft course at the end" })
  @ApiCreatedResponse({ type: CourseDetail })
  create(@Body() body: CreateCourseRequest): Promise<CourseDetail> {
    return this.courses.create(body);
  }

  @Post("reorder")
  @HttpCode(200)
  @ApiOperation({ operationId: "reorderCourses", summary: "Save the order of courses" })
  @ApiOkResponse({ type: CourseList })
  @ApiConflictResponse(ORDER_OUTDATED)
  reorder(@Body() body: ReorderRequest): Promise<CourseList> {
    return this.courses.reorderCourses(body.ids);
  }

  @Get(":id")
  @ApiOperation({ operationId: "getCourse", summary: "A course with its sections and exercises" })
  @ApiOkResponse({ type: CourseDetail })
  @ApiNotFoundResponse(COURSE_NOT_FOUND)
  get(@Param("id", ParseUUIDPipe) id: string): Promise<CourseDetail> {
    return this.courses.get(id);
  }

  @Patch(":id")
  @ApiOperation({ operationId: "updateCourse", summary: "Change the title or description" })
  @ApiOkResponse({ type: CourseDetail })
  @ApiNotFoundResponse(COURSE_NOT_FOUND)
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: UpdateCourseRequest,
  ): Promise<CourseDetail> {
    return this.courses.update(id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  @ApiOperation({
    operationId: "deleteCourse",
    summary: "Delete a course",
    description:
      "Soft delete: the course leaves the admin lists and the app; workouts and past sessions " +
      "keep their references.",
  })
  @ApiNoContentResponse()
  @ApiNotFoundResponse(COURSE_NOT_FOUND)
  async delete(@Param("id", ParseUUIDPipe) id: string): Promise<void> {
    await this.courses.delete(id);
  }

  @Post(":id/publish")
  @HttpCode(200)
  @ApiOperation({ operationId: "publishCourse", summary: "Publish a course" })
  @ApiOkResponse({ type: CourseDetail })
  @ApiNotFoundResponse(COURSE_NOT_FOUND)
  publish(@Param("id", ParseUUIDPipe) id: string): Promise<CourseDetail> {
    return this.courses.setStatus(id, "published");
  }

  @Post(":id/unpublish")
  @HttpCode(200)
  @ApiOperation({ operationId: "unpublishCourse", summary: "Turn a course back into a draft" })
  @ApiOkResponse({ type: CourseDetail })
  @ApiNotFoundResponse(COURSE_NOT_FOUND)
  unpublish(@Param("id", ParseUUIDPipe) id: string): Promise<CourseDetail> {
    return this.courses.setStatus(id, "draft");
  }

  @Put(":id/cover")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: COVER_MAX_BYTES, files: 1 } }))
  @ApiOperation({
    operationId: "setCourseCover",
    summary: "Upload the cover image (JPEG, PNG or WebP, at most 5 MB)",
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: { file: { type: "string", format: "binary" } },
      required: ["file"],
    },
  })
  @ApiOkResponse({ type: CourseDetail })
  @ApiNotFoundResponse(COURSE_NOT_FOUND)
  @ApiPayloadTooLargeResponse({ type: ErrorBody, description: "`PAYLOAD_TOO_LARGE`: over 5 MB." })
  @ApiUnsupportedMediaTypeResponse({
    type: ErrorBody,
    description: "`COVER_TYPE_UNSUPPORTED`: not a JPEG, PNG or WebP image.",
  })
  setCover(
    @Param("id", ParseUUIDPipe) id: string,
    @UploadedFile() file: UploadedImage | undefined,
  ): Promise<CourseDetail> {
    return this.courses.setCover(id, file);
  }

  @Delete(":id/cover")
  @ApiOperation({ operationId: "removeCourseCover", summary: "Remove the cover image" })
  @ApiOkResponse({ type: CourseDetail })
  @ApiNotFoundResponse(COURSE_NOT_FOUND)
  removeCover(@Param("id", ParseUUIDPipe) id: string): Promise<CourseDetail> {
    return this.courses.removeCover(id);
  }

  @Post(":id/sections")
  @ApiOperation({ operationId: "createSection", summary: "Add a section at the end" })
  @ApiCreatedResponse({ type: SectionSummary })
  @ApiNotFoundResponse(COURSE_NOT_FOUND)
  createSection(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: SectionRequest,
  ): Promise<SectionSummary> {
    return this.courses.createSection(id, body.title);
  }

  @Post(":id/sections/reorder")
  @HttpCode(200)
  @ApiOperation({ operationId: "reorderSections", summary: "Save the order of sections" })
  @ApiOkResponse({ type: CourseDetail })
  @ApiNotFoundResponse(COURSE_NOT_FOUND)
  @ApiConflictResponse(ORDER_OUTDATED)
  reorderSections(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: ReorderRequest,
  ): Promise<CourseDetail> {
    return this.courses.reorderSections(id, body.ids);
  }
}

@AdminController("sections", "admin-content")
export class AdminSectionsController {
  constructor(private readonly courses: CoursesService) {}

  @Patch(":id")
  @ApiOperation({ operationId: "renameSection", summary: "Rename a section" })
  @ApiOkResponse({ type: SectionSummary })
  @ApiNotFoundResponse(SECTION_NOT_FOUND)
  rename(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: SectionRequest,
  ): Promise<SectionSummary> {
    return this.courses.renameSection(id, body.title);
  }

  @Delete(":id")
  @HttpCode(204)
  @ApiOperation({
    operationId: "deleteSection",
    summary: "Delete a section and its exercises",
    description: "Soft delete, like courses: workouts and past sessions keep their references.",
  })
  @ApiNoContentResponse()
  @ApiNotFoundResponse(SECTION_NOT_FOUND)
  async delete(@Param("id", ParseUUIDPipe) id: string): Promise<void> {
    await this.courses.deleteSection(id);
  }

  @Post(":id/exercises/reorder")
  @HttpCode(200)
  @ApiOperation({
    operationId: "reorderExercises",
    summary: "Save the order of the exercises in a section",
  })
  @ApiOkResponse({ type: CourseDetail })
  @ApiNotFoundResponse(SECTION_NOT_FOUND)
  @ApiConflictResponse(ORDER_OUTDATED)
  reorderExercises(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: ReorderRequest,
  ): Promise<CourseDetail> {
    return this.courses.reorderExercises(id, body.ids);
  }
}
