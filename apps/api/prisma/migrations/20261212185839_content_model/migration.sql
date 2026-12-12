-- CreateEnum
CREATE TYPE "content_status" AS ENUM ('draft', 'published');

-- CreateEnum
CREATE TYPE "exercise_level" AS ENUM ('basic', 'advanced');

-- CreateEnum
CREATE TYPE "block_kind" AS ENUM ('warmup', 'cooldown');

-- CreateTable
CREATE TABLE "courses" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "cover_image_key" TEXT,
    "status" "content_status" NOT NULL DEFAULT 'draft',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "deleted_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sections" (
    "id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "deleted_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercises" (
    "id" UUID NOT NULL,
    "course_id" UUID,
    "section_id" UUID,
    "title" TEXT NOT NULL,
    "steps" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "goal" TEXT NOT NULL DEFAULT '',
    "common_mistakes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "skill_category_id" UUID,
    "level" "exercise_level" NOT NULL DEFAULT 'basic',
    "suitable_for" TEXT,
    "min_age_months" INTEGER,
    "contraindications" TEXT,
    "default_sets" INTEGER NOT NULL DEFAULT 1,
    "default_reps" INTEGER,
    "default_duration_s" INTEGER,
    "default_rest_s" INTEGER NOT NULL DEFAULT 0,
    "safety_note" TEXT,
    "status" "content_status" NOT NULL DEFAULT 'draft',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "deleted_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "exercises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_prerequisites" (
    "exercise_id" UUID NOT NULL,
    "prerequisite_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exercise_prerequisites_pkey" PRIMARY KEY ("exercise_id","prerequisite_id")
);

-- CreateTable
CREATE TABLE "skill_categories" (
    "id" UUID NOT NULL,
    "name" CITEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "skill_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipment" (
    "id" UUID NOT NULL,
    "name" CITEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_equipment" (
    "exercise_id" UUID NOT NULL,
    "equipment_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exercise_equipment_pkey" PRIMARY KEY ("exercise_id","equipment_id")
);

-- CreateTable
CREATE TABLE "blocks" (
    "id" UUID NOT NULL,
    "kind" "block_kind" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "block_items" (
    "id" UUID NOT NULL,
    "block_id" UUID NOT NULL,
    "exercise_id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "sets" INTEGER NOT NULL DEFAULT 1,
    "reps" INTEGER,
    "duration_s" INTEGER,
    "rest_s" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "block_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "courses_sort_order_idx" ON "courses"("sort_order");

-- CreateIndex
CREATE INDEX "sections_course_id_sort_order_idx" ON "sections"("course_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "sections_id_course_id_key" ON "sections"("id", "course_id");

-- CreateIndex
CREATE INDEX "exercises_course_id_section_id_sort_order_idx" ON "exercises"("course_id", "section_id", "sort_order");

-- CreateIndex
CREATE INDEX "exercises_section_id_idx" ON "exercises"("section_id");

-- CreateIndex
CREATE INDEX "exercises_skill_category_id_idx" ON "exercises"("skill_category_id");

-- CreateIndex
CREATE INDEX "exercise_prerequisites_prerequisite_id_idx" ON "exercise_prerequisites"("prerequisite_id");

-- CreateIndex
CREATE UNIQUE INDEX "skill_categories_name_key" ON "skill_categories"("name");

-- CreateIndex
CREATE UNIQUE INDEX "equipment_name_key" ON "equipment"("name");

-- CreateIndex
CREATE INDEX "exercise_equipment_equipment_id_idx" ON "exercise_equipment"("equipment_id");

-- CreateIndex
CREATE UNIQUE INDEX "blocks_kind_key" ON "blocks"("kind");

-- CreateIndex
CREATE INDEX "block_items_block_id_sort_order_idx" ON "block_items"("block_id", "sort_order");

-- CreateIndex
CREATE INDEX "block_items_exercise_id_idx" ON "block_items"("exercise_id");

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_section_id_course_id_fkey" FOREIGN KEY ("section_id", "course_id") REFERENCES "sections"("id", "course_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_skill_category_id_fkey" FOREIGN KEY ("skill_category_id") REFERENCES "skill_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_prerequisites" ADD CONSTRAINT "exercise_prerequisites_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_prerequisites" ADD CONSTRAINT "exercise_prerequisites_prerequisite_id_fkey" FOREIGN KEY ("prerequisite_id") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_equipment" ADD CONSTRAINT "exercise_equipment_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_equipment" ADD CONSTRAINT "exercise_equipment_equipment_id_fkey" FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "block_items" ADD CONSTRAINT "block_items_block_id_fkey" FOREIGN KEY ("block_id") REFERENCES "blocks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "block_items" ADD CONSTRAINT "block_items_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------- Hand-written rules (TS §4.2); Prisma cannot express these ----------

-- A generic exercise has neither course nor section; a course exercise has both (the composite
-- foreign key above keeps the section in the same course).
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_generic_check"
    CHECK (("course_id" IS NULL) = ("section_id" IS NULL));

-- Exactly one of repetitions and duration; positive numbers.
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_reps_or_duration_check"
    CHECK (("default_reps" IS NULL) <> ("default_duration_s" IS NULL));
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_numbers_check"
    CHECK ("default_sets" >= 1 AND "default_reps" >= 1 AND "default_duration_s" >= 1
           AND "default_rest_s" >= 0 AND "min_age_months" >= 0);
ALTER TABLE "block_items" ADD CONSTRAINT "block_items_reps_or_duration_check"
    CHECK (("reps" IS NULL) <> ("duration_s" IS NULL));
ALTER TABLE "block_items" ADD CONSTRAINT "block_items_numbers_check"
    CHECK ("sets" >= 1 AND "reps" >= 1 AND "duration_s" >= 1 AND "rest_s" >= 0);

-- An exercise is never its own prerequisite.
ALTER TABLE "exercise_prerequisites" ADD CONSTRAINT "exercise_prerequisites_not_self_check"
    CHECK ("exercise_id" <> "prerequisite_id");

-- An exercise never moves to another course or between course and generic, so the checks on
-- prerequisites and block items below only need to run when those rows are written.
CREATE FUNCTION "exercises_course_immutable"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW."course_id" IS DISTINCT FROM OLD."course_id" THEN
        RAISE EXCEPTION 'The course of an exercise cannot change'
            USING ERRCODE = 'check_violation', CONSTRAINT = 'exercises_course_immutable';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER "exercises_course_immutable" BEFORE UPDATE OF "course_id" ON "exercises"
    FOR EACH ROW EXECUTE FUNCTION "exercises_course_immutable"();

-- Prerequisites are exercises of the same course (FR-ADM-CONT-01).
CREATE FUNCTION "exercise_prerequisites_same_course"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM "exercises" e JOIN "exercises" p ON p."course_id" = e."course_id"
        WHERE e."id" = NEW."exercise_id" AND p."id" = NEW."prerequisite_id"
    ) THEN
        RAISE EXCEPTION 'A prerequisite must be an exercise of the same course'
            USING ERRCODE = 'check_violation', CONSTRAINT = 'exercise_prerequisites_same_course';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER "exercise_prerequisites_same_course"
    BEFORE INSERT OR UPDATE ON "exercise_prerequisites"
    FOR EACH ROW EXECUTE FUNCTION "exercise_prerequisites_same_course"();

-- Blocks hold generic exercises only (FR-ADM-CONT-06).
CREATE FUNCTION "block_items_generic_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM "exercises" WHERE "id" = NEW."exercise_id" AND "course_id" IS NULL
    ) THEN
        RAISE EXCEPTION 'A block can only contain generic exercises'
            USING ERRCODE = 'check_violation', CONSTRAINT = 'block_items_generic_only';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER "block_items_generic_only" BEFORE INSERT OR UPDATE OF "exercise_id" ON "block_items"
    FOR EACH ROW EXECUTE FUNCTION "block_items_generic_only"();

-- Exactly one warm-up and one cool-down block (unique kind above; the rows are never deleted).
INSERT INTO "blocks" ("id", "kind", "updated_at") VALUES
    (gen_random_uuid(), 'warmup', CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'cooldown', CURRENT_TIMESTAMP);

CREATE FUNCTION "blocks_no_delete"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'The warm-up and cool-down blocks cannot be deleted'
        USING ERRCODE = 'restrict_violation';
END $$;
CREATE TRIGGER "blocks_no_delete" BEFORE DELETE ON "blocks"
    FOR EACH ROW EXECUTE FUNCTION "blocks_no_delete"();
