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
