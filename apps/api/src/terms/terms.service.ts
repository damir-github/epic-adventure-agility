import { HttpStatus, Injectable, Logger } from "@nestjs/common";

import { AppException } from "../common/errors.js";
import { PrismaService } from "../database/prisma.service.js";
import { Prisma, type TermsVersion } from "../generated/prisma/client.js";
import { RedisService } from "../redis/redis.service.js";
import type {
  AdminTermsVersionList,
  PublishTermsVersionRequest,
  TermsVersionInfo,
  UserTermsVersion,
} from "./terms.dto.js";

/** Lifetime of the cached current versions; publishing also writes the cache. */
export const CURRENT_TTL_S = 60;
/** Lifetime of a user's "has accepted the current versions" mark. */
export const ACCEPTED_TTL_S = 60 * 60;

const CURRENT_KEY = "terms:current";
const acceptedKey = (userId: string) => `terms-accepted:${userId}`;

/**
 * Terms of use and privacy policy versions and their acceptance (FR-AUTH-03, TS §5.1).
 *
 * The gate runs on every app request, so it reads Redis only: `terms:current` holds the IDs of the
 * current versions, and `terms-accepted:{userId}` the current IDs the user was last found to have
 * accepted. Publishing changes `terms:current`, so every older mark stops matching at once.
 */
@Injectable()
export class TermsService {
  private readonly logger = new Logger(TermsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /** Publishes a new version; it is current at once and pending for every user. */
  async publish(body: PublishTermsVersionRequest, adminId: string): Promise<TermsVersionInfo> {
    const created = await this.prisma.$transaction(async (tx) => {
      // The newest version is current, so a new one must be strictly newer than the last.
      const latest = await tx.termsVersion.findFirst({
        where: { kind: body.kind },
        orderBy: { publishedAt: "desc" },
      });
      const now = Date.now();
      const publishedAt = new Date(latest ? Math.max(now, latest.publishedAt.getTime() + 1) : now);
      try {
        return await tx.termsVersion.create({
          data: { kind: body.kind, version: body.version, url: body.url, publishedAt },
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new AppException(
            "TERMS_VERSION_EXISTS",
            `Version ${body.version} of ${body.kind} exists already.`,
            HttpStatus.CONFLICT,
          );
        }
        throw error;
      }
    });
    await this.writeCurrent(await this.loadCurrent());
    this.logger.log(
      { adminId, termsVersionId: created.id, kind: created.kind, version: created.version },
      "Terms version published",
    );
    return toInfo(created);
  }

  async adminList(): Promise<AdminTermsVersionList> {
    const [versions, current, counts, activeUserCount] = await Promise.all([
      this.prisma.termsVersion.findMany({ orderBy: [{ publishedAt: "desc" }, { id: "asc" }] }),
      this.loadCurrent(),
      this.prisma.$queryRaw<{ id: string; count: bigint }[]>`
        SELECT a.terms_version_id AS id, count(*) AS count
        FROM terms_acceptances a JOIN users u ON u.id = a.user_id
        WHERE u.status = 'active'
        GROUP BY a.terms_version_id`,
      this.prisma.user.count({ where: { status: "active" } }),
    ]);
    const currentIds = new Set(current.map((v) => v.id));
    const accepted = new Map(counts.map((c) => [c.id, Number(c.count)]));
    return {
      items: versions.map((v) => ({
        ...toInfo(v),
        current: currentIds.has(v.id),
        acceptedCount: accepted.get(v.id) ?? 0,
      })),
      activeUserCount,
    };
  }

  /** The current versions with the user's acceptance of each. */
  async forUser(userId: string): Promise<UserTermsVersion[]> {
    const current = await this.loadCurrent();
    const acceptances = await this.prisma.termsAcceptance.findMany({
      where: { userId, termsVersionId: { in: current.map((v) => v.id) } },
    });
    const acceptedAt = new Map(acceptances.map((a) => [a.termsVersionId, a.acceptedAt]));
    return current.map((v) => ({
      ...toInfo(v),
      acceptedAt: acceptedAt.get(v.id)?.toISOString() ?? null,
    }));
  }

  /**
   * Records that the user accepted these versions. Only current versions can be accepted: one
   * replaced in the meantime answers `409 TERMS_VERSION_NOT_CURRENT`, and the app shows the new one.
   */
  async accept(userId: string, versionIds: readonly string[]): Promise<void> {
    const current = await this.loadCurrent();
    const currentIds = new Set(current.map((v) => v.id));
    const stale = versionIds.filter((id) => !currentIds.has(id));
    if (stale.length > 0) {
      throw new AppException(
        "TERMS_VERSION_NOT_CURRENT",
        "A newer version has been published; accept that one.",
        HttpStatus.CONFLICT,
        { versionIds: stale },
      );
    }
    await this.prisma.termsAcceptance.createMany({
      data: versionIds.map((termsVersionId) => ({ userId, termsVersionId })),
      skipDuplicates: true,
    });
    this.logger.log({ userId, termsVersionIds: versionIds }, "Terms accepted");
    await this.markIfAccepted(userId, current);
  }

  /** True if the user has accepted every current version (the gate of TS §5.1). */
  async hasAcceptedCurrent(userId: string): Promise<boolean> {
    let currentKey: string | undefined;
    let mark: string | null = null;
    try {
      const [cachedCurrent, cachedMark] = await this.redis.mget(CURRENT_KEY, acceptedKey(userId));
      currentKey = cachedCurrent ?? undefined;
      mark = cachedMark ?? null;
    } catch {
      // Redis unavailable: read the database.
    }
    if (currentKey !== undefined && mark === currentKey) return true;

    const current = await this.loadCurrent();
    if (currentKey === undefined) await this.fillCurrent(current);
    return this.markIfAccepted(userId, current);
  }

  /** Checks the database; if the user accepted every current version, caches that. */
  private async markIfAccepted(userId: string, current: TermsVersion[]): Promise<boolean> {
    const accepted = await this.prisma.termsAcceptance.count({
      where: { userId, termsVersionId: { in: current.map((v) => v.id) } },
    });
    if (accepted < current.length) return false;
    try {
      await this.redis.set(acceptedKey(userId), currentKeyOf(current), "EX", ACCEPTED_TTL_S);
    } catch {
      // Redis unavailable: the next request checks the database again.
    }
    return true;
  }

  /** The newest version of each kind. */
  private async loadCurrent(): Promise<TermsVersion[]> {
    return this.prisma.termsVersion.findMany({
      distinct: ["kind"],
      orderBy: [{ kind: "asc" }, { publishedAt: "desc" }],
    });
  }

  /**
   * After publishing: overwrite. On a miss: fill only if empty (`NX`), so a request that read the
   * database just before a publish cannot put the old versions back.
   */
  private async writeCurrent(current: TermsVersion[]): Promise<void> {
    try {
      await this.redis.set(CURRENT_KEY, currentKeyOf(current), "EX", CURRENT_TTL_S);
    } catch (error) {
      this.logger.warn({ err: error }, "Could not update the current terms cache");
      await this.redis.del(CURRENT_KEY).catch(() => undefined);
    }
  }

  private async fillCurrent(current: TermsVersion[]): Promise<void> {
    try {
      await this.redis.set(CURRENT_KEY, currentKeyOf(current), "EX", CURRENT_TTL_S, "NX");
    } catch {
      // Redis unavailable.
    }
  }
}

/** Identifies a set of current versions; "-" when nothing is published yet. */
function currentKeyOf(current: readonly TermsVersion[]): string {
  return current.length === 0 ? "-" : current.map((v) => v.id).join(",");
}

function toInfo(v: TermsVersion): TermsVersionInfo {
  return {
    id: v.id,
    kind: v.kind,
    version: v.version,
    url: v.url,
    publishedAt: v.publishedAt.toISOString(),
  };
}
