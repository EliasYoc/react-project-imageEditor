import { describe, expect, it } from "vitest";
import { createDefaultTextStyle } from "../model/factories";
import type { Gradient, Rgba, TextStyle } from "../model/types";
import { isAutomaticBlackOrWhite, paintedStrokeColor } from "./boxTextColor";

const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };
const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const YELLOW: Rgba = { r: 255, g: 224, b: 102, a: 1 };
const NAVY: Rgba = { r: 20, g: 30, b: 90, a: 1 };
const RED: Rgba = { r: 230, g: 30, b: 30, a: 1 };

const style = (extra: Partial<TextStyle> = {}) => ({
  ...createDefaultTextStyle(),
  ...extra,
});

const gradient = (from: Rgba, to: Rgba): Gradient => ({
  type: "linear",
  angle: 90,
  center: { x: 0.5, y: 0.5 },
  stops: [
    { id: "a", color: from, offset: 0 },
    { id: "b", color: to, offset: 1 },
  ],
});

describe("isAutomaticBlackOrWhite", () => {
  it("solo con el blanco o el negro que salen solos", () => {
    expect(isAutomaticBlackOrWhite(style({ color: WHITE }))).toBe(true);
    expect(isAutomaticBlackOrWhite(style({ color: BLACK }))).toBe(true);
    // El color principal, o el que lo acompaña.
    expect(isAutomaticBlackOrWhite(style({ color: RED }))).toBe(false);
    // Elegidos a mano: también un «Color propio» blanco.
    expect(isAutomaticBlackOrWhite(style({ customColor: WHITE }))).toBe(false);
    expect(
      isAutomaticBlackOrWhite(style({ gradient: gradient(RED, NAVY) }))
    ).toBe(false);
  });
});

describe("paintedStrokeColor", () => {
  it("con «Contraste automático», un texto nuevo (blanco) lleva el contorno negro", () => {
    expect(style().stroke.customColor).toBeNull();
    expect(paintedStrokeColor(style())).toEqual(BLACK);
  });

  it("contrasta con el color automático: blanco con un texto negro", () => {
    expect(paintedStrokeColor(style({ color: BLACK }))).toEqual(WHITE);
  });

  it("con «Color propio», contrasta con ese color y no con el automático", () => {
    // El automático es blanco (pediría negro), pero se ve el azul marino.
    expect(paintedStrokeColor(style({ customColor: NAVY }))).toEqual(WHITE);
    expect(
      paintedStrokeColor(style({ color: BLACK, customColor: YELLOW }))
    ).toEqual(BLACK);
  });

  it("con degradado, contrasta con la media de sus colores", () => {
    expect(
      paintedStrokeColor(style({ gradient: gradient(YELLOW, WHITE) }))
    ).toEqual(BLACK);
    // El texto es blanco por debajo, pero se ve el degradado oscuro.
    expect(
      paintedStrokeColor(style({ gradient: gradient(NAVY, BLACK) }))
    ).toEqual(WHITE);
  });

  it("un color elegido se pinta tal cual, aunque sea blanco sobre blanco", () => {
    const stroke = (customColor: Rgba) => ({
      ...style().stroke,
      customColor,
    });
    expect(paintedStrokeColor(style({ stroke: stroke(RED) }))).toEqual(RED);
    expect(paintedStrokeColor(style({ stroke: stroke(WHITE) }))).toEqual(WHITE);
  });
});
