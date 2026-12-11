import type { HealthReport } from "@eaa/api-contract";

export type HealthTone = "ok" | "warn" | "fail";

export interface HealthSummary {
  tone: HealthTone;
  label: string;
  detail: string;
}

/** What the system status card shows for a health report, or for an API that did not answer. */
export function summarizeHealth(report: HealthReport | undefined): HealthSummary {
  if (!report) {
    return { tone: "fail", label: "API unreachable", detail: "The API did not answer." };
  }
  const down = Object.entries(report.checks)
    .filter(([, status]) => status === "down")
    .map(([name]) => CHECK_LABELS[name] ?? name);
  if (report.status === "ok" && down.length === 0) {
    return { tone: "ok", label: "All systems up", detail: "Database and Redis respond." };
  }
  return { tone: "warn", label: "Degraded", detail: `Down: ${down.join(", ") || "unknown"}.` };
}

const CHECK_LABELS: Record<string, string> = { database: "Database", redis: "Redis" };
