import { describe, expect, it } from "@jest/globals";

import { maskEmail } from "./mask-email.js";

describe("maskEmail", () => {
  it("keeps the first letter and the domain", () => {
    expect(maskEmail("nina.gregl@example.com")).toBe("n***@example.com");
    expect(maskEmail("a@b.org")).toBe("a***@b.org");
  });

  it("fully masks anything that is not an address", () => {
    expect(maskEmail("not-an-email")).toBe("***");
    expect(maskEmail("@example.com")).toBe("***");
    expect(maskEmail("nina@")).toBe("***");
  });
});
