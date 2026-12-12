import { describe, expect, it } from "@jest/globals";

import { passwordProblem } from "./passwords.js";

describe("passwordProblem", () => {
  it("refuses passwords shorter than 10 characters", () => {
    expect(passwordProblem("123456789")).toBe("PASSWORD_TOO_SHORT");
    expect(passwordProblem("")).toBe("PASSWORD_TOO_SHORT");
  });

  it("refuses common passwords in any case", () => {
    expect(passwordProblem("qwertyuiop")).toBe("PASSWORD_TOO_COMMON");
    expect(passwordProblem("PassWord123")).toBe("PASSWORD_TOO_COMMON");
  });

  it("accepts a long, uncommon password", () => {
    expect(passwordProblem("agility weave poles 12")).toBeUndefined();
  });
});
