import { type ReactNode, useEffect, useRef, useState } from "react";

import { Icon, type IconName } from "./Icon";

export interface MenuItem {
  label: string;
  icon?: IconName;
  danger?: boolean;
  onSelect: () => void;
}

/**
 * The "…" menu of a row (admin mockups). Closes on selection, outside click, Escape, scrolling
 * and resizing. It is placed against the viewport, so containers with `overflow: hidden` (rounded
 * tables and boxes) never clip it.
 */
export function Menu({ label, items }: { label: string; items: (MenuItem | false)[] }) {
  const [position, setPosition] = useState<{ top: number; right: number }>();
  const open = position !== undefined;
  const setOpen = (next: boolean) => {
    const rect = ref.current?.getBoundingClientRect();
    setPosition(
      next && rect ? { top: rect.bottom + 4, right: window.innerWidth - rect.right } : undefined,
    );
  };
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const close = () => setPosition(undefined);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return (
    <div className="menu-wrap" ref={ref} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="iconbtn dark muted"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name="dots" />
      </button>
      {open && (
        <div className="menu" role="menu" style={position}>
          {items
            .filter((item): item is MenuItem => item !== false)
            .map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className={item.danger ? "danger" : undefined}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
              >
                {item.icon && <Icon name={item.icon} size="sm" />}
                {item.label}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

/** A modal dialog with a scrim; Escape and a scrim click close it. */
export function Dialog({
  labelledBy,
  onClose,
  onSubmit,
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  onSubmit?: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit?.();
        }}
      >
        {children}
      </form>
    </>
  );
}

/** "Delete …?" / "Unpublish …?" confirmation (admin mockup §3). */
export function ConfirmDialog({
  title,
  children,
  confirm,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  title: string;
  children: ReactNode;
  confirm: string;
  busy: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog labelledBy="confirm-title" onClose={onClose} onSubmit={onConfirm}>
      <h3 id="confirm-title">{title}</h3>
      {children}
      {error && (
        <div className="errbox" role="alert">
          <Icon name="warn" />
          <div>{error}</div>
        </div>
      )}
      <div className="acts">
        <button type="button" className="btn line" onClick={onClose}>
          Cancel
        </button>
        <button className="btn danger" disabled={busy} autoFocus>
          {busy ? "Working…" : confirm}
        </button>
      </div>
    </Dialog>
  );
}
