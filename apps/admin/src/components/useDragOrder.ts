import { type DragEvent, type KeyboardEvent, useState } from "react";

/** Moves `id` to `index`. */
export function moveTo(ids: readonly string[], id: string, index: number): string[] {
  const rest = ids.filter((other) => other !== id);
  rest.splice(Math.max(0, Math.min(index, rest.length)), 0, id);
  return rest;
}

/**
 * Drag-to-reorder for a list (FR-ADM-CONT-01): the handle is dragged, every row is a drop
 * target, and the list follows the pointer. The handle also moves its row with the arrow keys.
 * `onChange` gets the new order once, when the drag ends with a changed order.
 *
 * Each list keeps its own drag state, so nested lists (exercises in sections) do not react to
 * each other's drags.
 */
export function useDragOrder(ids: readonly string[], onChange: (ids: string[]) => void) {
  const [draft, setDraft] = useState<string[] | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const order = draft ?? [...ids];

  const finish = () => {
    if (draft && draft.join() !== ids.join()) onChange(draft);
    setDraft(null);
    setDragging(null);
  };

  return {
    order,
    dragging,
    /** For the drag handle (a button). */
    handleProps: (id: string, label: string) => ({
      draggable: true,
      "aria-label": `Move ${label}. Use the arrow keys.`,
      title: "Drag to reorder",
      onDragStart: (e: DragEvent<HTMLElement>) => {
        e.stopPropagation();
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", id);
        const row = e.currentTarget.closest("[data-row]");
        if (row) e.dataTransfer.setDragImage(row, 16, 16);
        setDragging(id);
        setDraft([...ids]);
      },
      onDragEnd: (e: DragEvent<HTMLElement>) => {
        e.stopPropagation();
        finish();
      },
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        const step = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
        if (!step) return;
        e.preventDefault();
        const index = ids.indexOf(id) + step;
        if (index < 0 || index >= ids.length) return;
        onChange(moveTo(ids, id, index));
        // Keep the focus on the moved handle after the list re-renders.
        const handle = e.currentTarget;
        requestAnimationFrame(() => handle.focus());
      },
    }),
    /** For each row: a drop target. */
    rowProps: (id: string) => ({
      "data-row": id,
      className: dragging === id ? "dragging" : undefined,
      onDragOver: (e: DragEvent<HTMLElement>) => {
        if (!dragging) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "move";
        if (id !== dragging && draft) {
          const next = moveTo(draft, dragging, draft.indexOf(id));
          if (next.join() !== draft.join()) setDraft(next);
        }
      },
      onDrop: (e: DragEvent<HTMLElement>) => {
        if (!dragging) return;
        e.preventDefault();
        e.stopPropagation();
      },
    }),
  };
}
