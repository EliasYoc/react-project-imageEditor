import { describe, expect, it } from "vitest";
import { shownFrameDate } from "./drawPhotoFrame";
import { longDate, numericDate, shortDate } from "./frameDates";

const taken = { year: 2024, month: 3, day: 2 };
const typed = { year: 2020, month: 12, day: 31 };

describe("la fecha de un marco", () => {
  it("se escribe larga, corta o con números, según el diseño", () => {
    expect(longDate(taken)).toBe("2 de marzo de 2024");
    expect(shortDate(taken)).toBe("2 mar 2024");
    expect(numericDate(taken)).toBe("02/03/2024");
  });

  it("es la de la foto; la del usuario solo sale si la foto no trae la suya", () => {
    const shown = (
      photoDate: typeof taken | null,
      customDate: typeof typed | null
    ) => shownFrameDate({ photoDate, customDate, isDateShown: true });
    expect(shown(taken, typed)).toBe(taken);
    expect(shown(null, typed)).toBe(typed);
    expect(shown(null, null)).toBeNull();
  });

  it("no sale si está oculta", () => {
    expect(
      shownFrameDate({ photoDate: taken, customDate: null, isDateShown: false })
    ).toBeNull();
  });
});
