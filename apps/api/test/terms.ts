import type { PrismaService } from "../src/database/prisma.service.js";

/**
 * Records that the user accepted the current terms and privacy versions, so routes behind the
 * terms gate work even when the database has published versions (e.g. a developer's own).
 */
export async function acceptCurrentTerms(prisma: PrismaService, userId: string): Promise<void> {
  const current = await prisma.termsVersion.findMany({
    distinct: ["kind"],
    orderBy: [{ kind: "asc" }, { publishedAt: "desc" }],
  });
  await prisma.termsAcceptance.createMany({
    data: current.map((v) => ({ userId, termsVersionId: v.id })),
    skipDuplicates: true,
  });
}
