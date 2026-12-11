import { Icon } from "../components/Icon";

/** An error message above a sign-in form. */
export function Message({ text }: { text: string }) {
  return (
    <div className="errbox" role="alert" style={{ marginBottom: 14 }}>
      <Icon name="warn" />
      <div>{text}</div>
    </div>
  );
}
