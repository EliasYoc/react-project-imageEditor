import { describe, expect, it } from "vitest";
import type { TemperatureUnit } from "../../model/types";
import {
  convertTemperature,
  formatTemperature,
  isAllowedTemperatureText,
  parseTemperature,
  shownTemperature,
  temperatureRange,
  toggleTemperatureSign,
} from "./weatherTemperature";

const shown = (
  value: number,
  typedIn: TemperatureUnit,
  unit: TemperatureUnit
) => shownTemperature({ typed: { value, unit: typedIn }, unit });

describe("temperatura del clima", () => {
  it("convierte entre °C y °F", () => {
    expect(convertTemperature(100, "C", "F")).toBe(212);
    expect(convertTemperature(-40, "F", "C")).toBe(-40);
    expect(convertTemperature(24, "C", "C")).toBe(24);
    expect(shown(30, "C", "F")).toBe(86);
    expect(shown(86, "F", "C")).toBe(30);
  });

  it("ir y volver de unidad no cambia lo escrito, aunque redondee por el camino", () => {
    // 71 °F son 21,7 °C: se ven 22 °C, pero al volver siguen siendo 71 °F.
    expect(shown(71, "F", "C")).toBe(22);
    expect(shown(71, "F", "F")).toBe(71);
    for (const unit of ["C", "F"] as const) {
      const { min, max } = temperatureRange(unit);
      for (let value = min; value <= max; value++) {
        expect(shown(value, unit, unit)).toBe(value);
      }
    }
  });

  it("sin temperatura (el campo vacío) no muestra nada, en ninguna unidad", () => {
    expect(shownTemperature({ typed: null, unit: "C" })).toBeNull();
    expect(shownTemperature({ typed: null, unit: "F" })).toBeNull();
    expect(formatTemperature(null)).toBe("");
  });

  it("no muestra «−0»", () => {
    expect(Object.is(shown(31.8, "F", "C"), 0)).toBe(true);
    expect(formatTemperature(shown(31.8, "F", "C"))).toBe("0");
  });

  it("el rango va de −90 a 60 °C, o de −130 a 140 °F", () => {
    expect(temperatureRange("C")).toEqual({ min: -90, max: 60 });
    expect(temperatureRange("F")).toEqual({ min: -130, max: 140 });
  });

  it("lee lo escrito: enteros dentro del rango, con − o con guion", () => {
    expect(parseTemperature("24", "C")).toEqual({ value: 24, unit: "C" });
    expect(parseTemperature(" −3 ", "C")).toEqual({ value: -3, unit: "C" });
    expect(parseTemperature("-3", "F")).toEqual({ value: -3, unit: "F" });
    expect(parseTemperature("-0", "C")).toEqual({ value: 0, unit: "C" });
    expect(parseTemperature("140", "F")).toEqual({ value: 140, unit: "F" });
    for (const text of ["", "−", "2,5", "abc", "61", "-91", "1000"]) {
      expect(parseTemperature(text, "C")).toBeNull();
    }
  });

  it("el campo solo deja escribir un entero del rango, o vacío o el signo para empezar", () => {
    for (const text of ["", "-", "−", "7", "60", "-90", "−5", "-0"]) {
      expect(isAllowedTemperatureText(text, "C")).toBe(true);
    }
    for (const text of ["70", "61", "-91", "2,5", "2.", "a", "--", "1000"]) {
      expect(isAllowedTemperatureText(text, "C")).toBe(false);
    }
    // En °F, el rango es otro: 140 sí, 141 no.
    expect(isAllowedTemperatureText("140", "F")).toBe(true);
    expect(isAllowedTemperatureText("141", "F")).toBe(false);
  });

  it("escribe los negativos con el signo menos y «±» lo cambia", () => {
    expect(formatTemperature(-3)).toBe("−3");
    expect(formatTemperature(12)).toBe("12");
    expect(toggleTemperatureSign("12")).toBe("−12");
    expect(toggleTemperatureSign("−12")).toBe("12");
    expect(toggleTemperatureSign("-12")).toBe("12");
  });
});
