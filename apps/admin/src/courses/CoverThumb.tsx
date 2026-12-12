import { Icon } from "../components/Icon";

/** A course cover, or the placeholder when there is none. */
export function CoverThumb({ url, big }: { url: string | null; big?: boolean }) {
  return (
    <div className={big ? "thumb big" : "thumb"}>
      {url ? <img src={url} alt="" /> : <Icon name="book" size={big ? "lg" : undefined} />}
    </div>
  );
}
