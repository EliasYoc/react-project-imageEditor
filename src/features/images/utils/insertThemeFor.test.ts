import { describe, expect, it } from "vitest";
import { insertThemeFor } from "./insertThemeFor";

describe("insertThemeFor", () => {
  it("cambia de diseño cada mes, no a mitad de uno", () => {
    const themeOn = (month: number, day: number) =>
      insertThemeFor(new Date(2027, month - 1, day)).id;
    expect(themeOn(1, 1)).toBe("mosaic");
    expect(themeOn(1, 31)).toBe("mosaic");
    expect(themeOn(2, 1)).toBe("comic");
    expect(themeOn(3, 1)).toBe("mosaic");
    expect(themeOn(12, 31)).toBe("comic");
  });
});
