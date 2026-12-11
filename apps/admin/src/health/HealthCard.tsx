import { useQuery } from "@tanstack/react-query";

import { api } from "../api";
import { Icon } from "../components/Icon";
import { summarizeHealth } from "./health";

/** API, database and Redis status from `GET /v1/health` (the generated client). */
export function HealthCard() {
  const health = useQuery({
    queryKey: ["health"],
    // 503 carries a report too, so both data and error bodies are used.
    queryFn: async () => {
      const { data, error } = await api.GET("/v1/health");
      if (data) return data;
      if (error && "checks" in error) return error;
      throw new Error("API unreachable");
    },
    refetchInterval: 30_000,
    retry: false,
  });

  const summary = health.isPending ? undefined : summarizeHealth(health.data);
  const pill = summary ? { ok: "pub", warn: "warn", fail: "fail" }[summary.tone] : "draft";

  return (
    <section className="card" aria-labelledby="health-title">
      <div className="cardh">
        <h3 id="health-title">System status</h3>
        <div className="grow" />
        <span className="s">GET /v1/health</span>
      </div>
      <div className="row" style={{ alignItems: "center" }} data-testid="health-status">
        <span className={`pill ${pill}`}>{summary?.label ?? "Checking…"}</span>
        <span className="muted">{summary?.detail}</span>
      </div>
      {summary?.tone === "fail" && (
        <div className="errbox" style={{ marginTop: 12 }}>
          <Icon name="warn" />
          <div>Start the API (`pnpm --filter @eaa/api dev`) and the local stack.</div>
        </div>
      )}
    </section>
  );
}
