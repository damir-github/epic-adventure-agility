// Creates sample content for local development (M2-01): skill categories, equipment, a published
// course with two sections and four exercises (one with a prerequisite), generic exercises and
// the warm-up and cool-down blocks.
//   pnpm --filter @eaa/api db:seed
// Safe to run again: it does nothing when the sample course exists. Never run it in production.
import "reflect-metadata";

import { configOrExit } from "../bootstrap.js";
import { PrismaService } from "../database/prisma.service.js";
import type { Prisma } from "../generated/prisma/client.js";

const SAMPLE_COURSE_TITLE = "Sample course: Foundations of handling";

const SKILL_CATEGORIES = ["Collection", "Extension", "Turns", "Grids"];
const EQUIPMENT = ["Jump", "Cones", "Tunnel", "Wing", "Target"];

type ExerciseSeed = Omit<
  Prisma.ExerciseUncheckedCreateInput,
  "courseId" | "sectionId" | "skillCategoryId"
> & { category: string; equipment: string[] };

const config = configOrExit();
if (config.nodeEnv === "production") {
  process.stderr.write("The sample content is for development only.\n");
  process.exit(1);
}
const prisma = new PrismaService(config);

try {
  if (await prisma.course.findFirst({ where: { title: SAMPLE_COURSE_TITLE, deletedAt: null } })) {
    process.stdout.write("The sample content already exists; nothing to do.\n");
  } else {
    await prisma.$transaction(async (tx) => {
      const categories = new Map<string, string>();
      for (const [i, name] of SKILL_CATEGORIES.entries()) {
        const row = await tx.skillCategory.upsert({
          where: { name },
          create: { name, sortOrder: i },
          update: {},
        });
        categories.set(name, row.id);
      }
      const equipment = new Map<string, string>();
      for (const [i, name] of EQUIPMENT.entries()) {
        const row = await tx.equipment.upsert({
          where: { name },
          create: { name, sortOrder: i },
          update: {},
        });
        equipment.set(name, row.id);
      }

      const toData = (seed: ExerciseSeed, sortOrder: number) => {
        const { category, equipment: items, ...fields } = seed;
        return {
          ...fields,
          sortOrder,
          status: "published" as const,
          skillCategoryId: categories.get(category),
          equipment: { create: items.map((name) => ({ equipmentId: equipment.get(name)! })) },
        };
      };

      const course = await tx.course.create({
        data: {
          title: SAMPLE_COURSE_TITLE,
          description: "Short exercises that build the basics of handling on a course.",
          status: "published",
        },
      });
      const sections: { title: string; exercises: ExerciseSeed[] }[] = [
        {
          title: "Wraps and collection",
          exercises: [
            {
              title: "Wrap around a wing",
              steps: [
                "Place one wing in an open space.",
                "Send the dog around the wing with your near hand.",
                "Reward as the dog comes out of the turn.",
              ],
              goal: "The dog turns tightly around the wing on a hand signal.",
              commonMistakes: ["Moving towards the wing with the dog", "Rewarding too late"],
              category: "Collection",
              equipment: ["Wing"],
              level: "basic",
              suitableFor: "Young dogs",
              minAgeMonths: 6,
              defaultSets: 3,
              defaultReps: 5,
              defaultRestS: 60,
            },
            {
              title: "Wrap and jump",
              steps: [
                "Set a low jump next to the wing.",
                "Send the dog around the wing.",
                "Cue the jump as the dog exits the wrap.",
                "Reward after the landing.",
              ],
              goal: "The dog collects for the wrap and then extends over the jump.",
              category: "Collection",
              equipment: ["Wing", "Jump"],
              level: "advanced",
              minAgeMonths: 12,
              contraindications: "Not for dogs with joint problems.",
              defaultSets: 3,
              defaultReps: 4,
              defaultRestS: 90,
              safetyNote: "Keep the bar at elbow height or lower.",
            },
          ],
        },
        {
          title: "Lines and extension",
          exercises: [
            {
              title: "Tunnel line",
              steps: [
                "Place the tunnel straight.",
                "Send the dog through from a distance.",
                "Throw the reward ahead at the exit.",
              ],
              goal: "The dog drives through the tunnel ahead of the handler.",
              category: "Extension",
              equipment: ["Tunnel"],
              level: "basic",
              defaultSets: 2,
              defaultDurationS: 120,
              defaultRestS: 60,
            },
            {
              title: "Grid of three jumps",
              steps: [
                "Set three low jumps in a line.",
                "Release the dog from a sit-stay.",
                "Run parallel and reward at the end.",
              ],
              goal: "The dog finds its stride over a row of jumps.",
              category: "Grids",
              equipment: ["Jump"],
              level: "basic",
              defaultSets: 3,
              defaultReps: 3,
              defaultRestS: 60,
            },
          ],
        },
      ];
      const exerciseIds = new Map<string, string>();
      for (const [s, section] of sections.entries()) {
        const row = await tx.section.create({
          data: { courseId: course.id, title: section.title, sortOrder: s },
        });
        for (const [e, seed] of section.exercises.entries()) {
          const exercise = await tx.exercise.create({
            data: { ...toData(seed, e), courseId: course.id, sectionId: row.id },
          });
          exerciseIds.set(seed.title, exercise.id);
        }
      }
      await tx.exercisePrerequisite.create({
        data: {
          exerciseId: exerciseIds.get("Wrap and jump")!,
          prerequisiteId: exerciseIds.get("Wrap around a wing")!,
        },
      });

      const generic: ExerciseSeed[] = [
        {
          title: "Trot in circles",
          steps: ["Walk the dog for a minute.", "Trot in big circles.", "Change direction."],
          goal: "Warm up the muscles before training.",
          category: "Extension",
          equipment: [],
          defaultDurationS: 180,
        },
        {
          title: "Cookie stretches",
          steps: [
            "Hold a treat at the dog's shoulder.",
            "Let the dog follow it to each side.",
            "Hold each stretch for a few seconds.",
          ],
          goal: "Loosen the neck and back.",
          category: "Turns",
          equipment: [],
          defaultReps: 5,
        },
        {
          title: "Slow walk",
          steps: ["Walk on a loose lead.", "Keep a calm pace.", "Let the dog sniff."],
          goal: "Cool down after training.",
          category: "Extension",
          equipment: [],
          defaultDurationS: 300,
        },
      ];
      const genericIds: string[] = [];
      for (const [i, seed] of generic.entries()) {
        genericIds.push((await tx.exercise.create({ data: toData(seed, i) })).id);
      }
      const blocks = await tx.block.findMany();
      const blockId = (kind: "warmup" | "cooldown") => blocks.find((b) => b.kind === kind)!.id;
      const items = [
        { blockId: blockId("warmup"), exerciseId: genericIds[0]!, sortOrder: 0, durationS: 180 },
        { blockId: blockId("warmup"), exerciseId: genericIds[1]!, sortOrder: 1, reps: 5 },
        { blockId: blockId("cooldown"), exerciseId: genericIds[2]!, sortOrder: 0, durationS: 300 },
      ];
      // Blocks the developer already filled are left as they are.
      const filled = new Set(
        (await tx.blockItem.findMany({ select: { blockId: true }, distinct: ["blockId"] })).map(
          (i) => i.blockId,
        ),
      );
      await tx.blockItem.createMany({ data: items.filter((i) => !filled.has(i.blockId)) });
    });
    process.stdout.write(
      `Sample content created: "${SAMPLE_COURSE_TITLE}", generic exercises and blocks.\n`,
    );
  }
} finally {
  await prisma.$disconnect();
}
