import { Icon } from "../components/Icon";
import { PageHeader } from "../layout/AdminLayout";

/** A page whose content is built in a later task. */
export function PlaceholderPage({ title, task }: { title: string; task: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="mbody">
        <div className="infobox">
          <Icon name="info" />
          <div>This page is built in task {task} (see docs/implementation-plan.md).</div>
        </div>
      </div>
    </>
  );
}
