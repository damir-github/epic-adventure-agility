import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
} from "class-validator";

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export const CONTENT_STATUSES = ["draft", "published"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];
export const EXERCISE_LEVELS = ["basic", "advanced"] as const;
export type ExerciseLevel = (typeof EXERCISE_LEVELS)[number];

export const TITLE_MAX = 120;
export const DESCRIPTION_MAX = 1000;
/** Cover images: JPEG, PNG or WebP up to 5 MB, stored as uploaded. */
export const COVER_MAX_BYTES = 5 * 1024 * 1024;

export class CreateCourseRequest {
  @ApiProperty({ example: "Jumping Foundations", minLength: 1, maxLength: TITLE_MAX })
  @Transform(trim)
  @IsString()
  @Length(1, TITLE_MAX)
  title!: string;

  @ApiPropertyOptional({
    example: "Collection, wraps and grids for a confident jumper.",
    maxLength: DESCRIPTION_MAX,
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(DESCRIPTION_MAX)
  description?: string;
}

/** Changes to a course; omitted fields stay as they are. */
export class UpdateCourseRequest {
  @ApiPropertyOptional({ minLength: 1, maxLength: TITLE_MAX })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, TITLE_MAX)
  title?: string;

  @ApiPropertyOptional({ maxLength: DESCRIPTION_MAX })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(DESCRIPTION_MAX)
  description?: string;
}

export class SectionRequest {
  @ApiProperty({ example: "Collection", minLength: 1, maxLength: TITLE_MAX })
  @Transform(trim)
  @IsString()
  @Length(1, TITLE_MAX)
  title!: string;
}

/** New order after a drag (see `reorder`): the listed items, in their new order. */
export class ReorderRequest {
  @ApiProperty({
    type: [String],
    format: "uuid",
    description:
      "The items in their new order. They take the places they hold now; items not listed " +
      "(e.g. added meanwhile) keep theirs.",
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @ArrayUnique()
  @IsUUID("all", { each: true })
  ids!: string[];
}

export class CourseSummary {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ enum: CONTENT_STATUSES, enumName: "ContentStatus" })
  status!: ContentStatus;

  @ApiProperty({
    type: "string",
    nullable: true,
    description: "Pre-signed URL of the cover image, valid for at least an hour.",
  })
  coverImageUrl!: string | null;

  @ApiProperty({ description: "Sections (not deleted)." })
  sectionCount!: number;

  @ApiProperty({ description: "Exercises in those sections, drafts included." })
  exerciseCount!: number;

  @ApiProperty({ description: "Exercises that are drafts." })
  draftExerciseCount!: number;

  @ApiProperty({ format: "date-time" })
  updatedAt!: string;
}

export class CourseList {
  @ApiProperty({ type: [CourseSummary], description: "In the order of the app." })
  items!: CourseSummary[];
}

/** An exercise as the course page lists it. */
export class ExerciseRow {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ enum: EXERCISE_LEVELS, enumName: "ExerciseLevel" })
  level!: ExerciseLevel;

  @ApiProperty({ enum: CONTENT_STATUSES, enumName: "ContentStatus" })
  status!: ContentStatus;

  @ApiProperty({ type: "string", nullable: true })
  skillCategory!: string | null;

  @ApiProperty({ type: [String] })
  equipment!: string[];
}

export class SectionSummary {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty()
  title!: string;
}

export class SectionDetail extends SectionSummary {
  @ApiProperty({ type: [ExerciseRow], description: "In the order of the app." })
  exercises!: ExerciseRow[];
}

export class CourseDetail extends CourseSummary {
  @ApiProperty({ type: [SectionDetail], description: "In the order of the app." })
  sections!: SectionDetail[];
}
