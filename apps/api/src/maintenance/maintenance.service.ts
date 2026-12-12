import { Injectable, Logger } from "@nestjs/common";

import { AuthStatusCache } from "../app-auth/auth-status.cache.js";
import { PrismaService } from "../database/prisma.service.js";

const DAY_MS = 24 * 60 * 60 * 1000;
/** A device not used for this long is released (FR-AUTH-06). */
export const DEVICE_UNUSED_MS = 60 * DAY_MS;
/**
 * Expired invitation and reset links are kept this long, so a link opened shortly after it
 * expired still answers "expired" (410) rather than "invalid" (404).
 */
export const EXPIRED_LINK_GRACE_MS = 7 * DAY_MS;

export interface ReleaseDevicesResult {
  released: number;
}

export interface CleanupTokensResult {
  invitations: number;
  passwordResets: number;
  refreshTokens: number;
}

/**
 * Account maintenance run by the worker every day (TS §12). Both jobs take `now`, so tests control
 * the clock, and both are idempotent: a second run at the same time changes nothing.
 */
@Injectable()
export class MaintenanceService {
  private readonly logger = new Logger(MaintenanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly status: AuthStatusCache,
  ) {}

  /** `devices.release`: signs out devices whose `last_seen_at` is older than 60 days. */
  async releaseDevices(now: Date): Promise<ReleaseDevicesResult> {
    const cutoff = new Date(now.getTime() - DEVICE_UNUSED_MS);
    const ids = await this.prisma.$transaction(async (tx) => {
      // The condition is checked again by the UPDATE, so a device used meanwhile stays.
      const rows = await tx.$queryRaw<{ id: string }[]>`
        UPDATE devices SET revoked_at = ${now}, updated_at = ${now}
        WHERE revoked_at IS NULL AND last_seen_at < ${cutoff}
        RETURNING id`;
      const deviceIds = rows.map((r) => r.id);
      if (deviceIds.length > 0) {
        await tx.refreshToken.updateMany({
          where: { deviceId: { in: deviceIds }, revokedAt: null },
          data: { revokedAt: now },
        });
      }
      return deviceIds;
    });
    await this.status.devicesChanged(ids);
    this.logger.log(
      { released: ids.length, cutoff: cutoff.toISOString() },
      "Unused devices released",
    );
    return { released: ids.length };
  }

  /**
   * `tokens.cleanup`: deletes refresh tokens past their expiry, and invitation and reset links
   * expired for more than 7 days. The newest invitation of each user stays: the admin shows it
   * (sent, expired, accepted) and its link keeps answering accordingly.
   */
  async cleanupTokens(now: Date): Promise<CleanupTokensResult> {
    const linkCutoff = new Date(now.getTime() - EXPIRED_LINK_GRACE_MS);
    const [invitations, passwordResets, refreshTokens] = await Promise.all([
      this.prisma.$executeRaw`
        DELETE FROM invitations i
        WHERE i.expires_at < ${linkCutoff}
          AND EXISTS (
            SELECT 1 FROM invitations newer
            WHERE newer.user_id = i.user_id AND newer.created_at > i.created_at
          )`,
      this.prisma.passwordReset
        .deleteMany({ where: { expiresAt: { lt: linkCutoff } } })
        .then((r) => r.count),
      this.prisma.refreshToken
        .deleteMany({ where: { expiresAt: { lt: now } } })
        .then((r) => r.count),
    ]);
    const result = { invitations, passwordResets, refreshTokens };
    this.logger.log(result, "Expired tokens deleted");
    return result;
  }
}
