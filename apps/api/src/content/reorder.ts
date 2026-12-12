/**
 * The new order of a list after the admin dragged some of its items: the `moved` items take the
 * places they hold now, in the order given, and every other item stays where it is. So a request
 * that names only the items the admin saw never disturbs items added meanwhile elsewhere.
 * Returns `undefined` if `moved` names an item that is not in `current` (deleted meanwhile).
 */
export function reorder(
  current: readonly string[],
  moved: readonly string[],
): string[] | undefined {
  const movedSet = new Set(moved);
  if (movedSet.size !== moved.length) return undefined;
  if (moved.some((id) => !current.includes(id))) return undefined;
  let next = 0;
  return current.map((id) => (movedSet.has(id) ? moved[next++]! : id));
}
