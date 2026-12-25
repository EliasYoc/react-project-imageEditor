import { describe, expect, it } from "vitest";
import {
  dateFromInput,
  dateInputValue,
  hourFromField,
  isAllowedFieldText,
  maxHourInField,
} from "./timeDateFields";

describe("campos de la hora", () => {
  it("solo deja escribir hasta dos cifras que no pasen del máximo", () => {
    expect(isAllowedFieldText("", 12)).toBe(true);
    expect(isAllowedFieldText("09", 12)).toBe(true);
    expect(isAllowedFieldText("13", maxHourInField(true))).toBe(false);
    expect(isAllowedFieldText("23", maxHourInField(false))).toBe(true);
    expect(isAllowedFieldText("1a", 59)).toBe(false);
    expect(isAllowedFieldText("123", 59)).toBe(false);
  });

  it("en 12 h, la hora sigue en la mañana o la tarde que tenía", () => {
    expect(hourFromField("9", true, false)).toBe(9);
    expect(hourFromField("9", true, true)).toBe(21);
    expect(hourFromField("12", true, false)).toBe(0);
    expect(hourFromField("12", true, true)).toBe(12);
    // «0» es el principio de «01»: todavía no es una hora.
    expect(hourFromField("0", true, false)).toBeNull();
    expect(hourFromField("", true, false)).toBeNull();
  });

  it("en 24 h, la hora es lo escrito", () => {
    expect(hourFromField("0", false, true)).toBe(0);
    expect(hourFromField("17", false, false)).toBe(17);
  });
});

describe("campo de la fecha", () => {
  it("va y vuelve del valor del input", () => {
    const date = { year: 2026, month: 3, day: 7 };
    expect(dateInputValue(date)).toBe("2026-03-07");
    expect(dateFromInput("2026-03-07")).toEqual(date);
  });

  it("no acepta una fecha vacía, a medio escribir o fuera de 1900–2100", () => {
    expect(dateFromInput("")).toBeNull();
    expect(dateFromInput("0002-03-07")).toBeNull();
    expect(dateFromInput("2101-01-01")).toBeNull();
    expect(dateFromInput("1900-01-01")).toEqual({
      year: 1900,
      month: 1,
      day: 1,
    });
  });
});
