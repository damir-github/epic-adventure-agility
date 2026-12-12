/** BullMQ queue and job names shared by the API (producer) and the worker (TS §12). */
export const SYSTEM_QUEUE = "system";

export const SystemJob = {
  /** Test job: the worker answers with `{ pong: true }`. Used to check the worker runs. */
  Ping: "ping",
} as const;

export interface PingResult {
  pong: true;
  processedAt: string;
}

/** Outgoing email (TS §12 `email.send`, TS §13). */
export const EMAIL_QUEUE = "email";

export const EmailJob = {
  Send: "email.send",
} as const;

/** Scheduled account maintenance (TS §12 `devices.release`, `tokens.cleanup`). */
export const MAINTENANCE_QUEUE = "maintenance";

export const MaintenanceJob = {
  /** Daily: revoke devices unused for 60 days (FR-AUTH-06). */
  ReleaseDevices: "devices.release",
  /** Daily: delete expired invitations, reset links and refresh tokens. */
  CleanupTokens: "tokens.cleanup",
} as const;
