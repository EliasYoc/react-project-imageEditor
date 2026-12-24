import { describe, expect, it } from "vitest";
import type { TemperatureUnit, WeatherDesign } from "../../model/types";
import {
  convertTemperature,
  formatTemperature,
  isAllowedTemperatureText,
  parseTemperature,
  passedDesignLimit,
  stickerTemperature,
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

  it("Soleado, Lluvia y Tormenta no la llevan desde −11 °C para abajo, ni Nieve desde 6 °C para arriba, en °C o en °F", () => {
    const sticker = (
      design: WeatherDesign,
      value: number,
      unit: TemperatureUnit
    ) => stickerTemperature({ design, typed: { value, unit }, unit });
    expect(sticker("sunny", -10, "C")).toBe(-10);
    expect(sticker("sunny", -11, "C")).toBeNull();
    // 14 °F son −10 °C; 13 °F, −10,6, que redondea a −11.
    expect(sticker("sunny", 14, "F")).toBe(14);
    expect(sticker("sunny", 13, "F")).toBeNull();
    expect(sticker("snow", 5, "C")).toBe(5);
    expect(sticker("snow", 6, "C")).toBeNull();
    // 41 °F son 5 °C; 42 °F, 5,6, que redondea a 6.
    expect(sticker("snow", 41, "F")).toBe(41);
    expect(sticker("snow", 42, "F")).toBeNull();
    for (const design of ["rain", "storm"] as const) {
      expect(sticker(design, -10, "C")).toBe(-10);
      expect(sticker(design, -11, "C")).toBeNull();
      expect(sticker(design, 50, "C")).toBe(50);
    }
    expect(sticker("night", -60, "C")).toBe(-60);
    expect(sticker("night", 50, "C")).toBe(50);
    // Sin temperatura no hay límite que pasar.
    expect(
      passedDesignLimit({ design: "sunny", typed: null, unit: "C" })
    ).toBeNull();
  });

  it("el límite que pasa sale en la unidad en que se ve", () => {
    const typed = { value: -20, unit: "C" } as const;
    expect(passedDesignLimit({ design: "sunny", typed, unit: "C" })).toEqual({
      isMinimum: true,
      value: -10,
    });
    expect(passedDesignLimit({ design: "sunny", typed, unit: "F" })).toEqual({
      isMinimum: true,
      value: 14,
    });
    expect(
      passedDesignLimit({
        design: "snow",
        typed: { value: 30, unit: "C" },
        unit: "F",
      })
    ).toEqual({ isMinimum: false, value: 41 });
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
