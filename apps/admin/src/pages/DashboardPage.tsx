import { Icon } from "../components/Icon";
import { HealthCard } from "../health/HealthCard";
import { PageHeader } from "../layout/AdminLayout";

export function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="mbody">
        <HealthCard />
        <div className="infobox">
          <Icon name="info" />
          <div>Statistics (active users, sessions, drop-off) arrive with task M9-02.</div>
        </div>
      </div>
    </>
  );
}
