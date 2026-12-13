import { describe, expect, it } from "vitest";
import { formatVersionLabel } from "./versionLabel";

describe("formatVersionLabel", () => {
  it("dice la fecha y la hora del build, en español", () => {
    expect(formatVersionLabel(new Date(2026, 11, 6, 18, 5))).toBe(
      "Versión del 6 dic 2026, 18:05"
    );
  });
});
