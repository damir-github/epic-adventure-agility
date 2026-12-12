import { describe, expect, it } from "@jest/globals";

import { reorder } from "./reorder.js";

describe("reorder", () => {
  it("applies the order of the whole list", () => {
    expect(reorder(["a", "b", "c"], ["c", "a", "b"])).toEqual(["c", "a", "b"]);
  });

  it("moves listed items within the places they hold and leaves the others", () => {
    // "x" was added by someone else after the admin loaded a, b, c.
    expect(reorder(["a", "x", "b", "c"], ["c", "b", "a"])).toEqual(["c", "x", "b", "a"]);
  });

  it("refuses unknown or repeated items", () => {
    expect(reorder(["a", "b"], ["b", "z"])).toBeUndefined();
    expect(reorder(["a", "b"], ["a", "a"])).toBeUndefined();
  });
});
