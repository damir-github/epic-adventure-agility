import { describe, expect, it } from "vitest";

import { moveTo } from "./useDragOrder";

describe("moveTo", () => {
  it("moves an item up or down", () => {
    expect(moveTo(["a", "b", "c"], "c", 0)).toEqual(["c", "a", "b"]);
    expect(moveTo(["a", "b", "c"], "a", 2)).toEqual(["b", "c", "a"]);
  });

  it("clamps the index", () => {
    expect(moveTo(["a", "b"], "a", 9)).toEqual(["b", "a"]);
    expect(moveTo(["a", "b"], "b", -1)).toEqual(["b", "a"]);
  });
});
