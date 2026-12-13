import { describe, expect, it } from "vitest";
import {
  SELECTION_BAR_GAP as GAP,
  SELECTION_BAR_MARGIN as MARGIN,
  placeSelectionBar,
} from "./selectionBarPlacement";

/** Una pantalla de 400 × 800 con la cabecera (60) y la barra inferior (700). */
const area = { top: 60, bottom: 700, width: 400 };
const bar = { width: 100, height: 40 };

describe("placeSelectionBar", () => {
  it("va centrada debajo del marco", () => {
    const frame = { x: 100, y: 200, width: 200, height: 80 };
    expect(placeSelectionBar(frame, bar, area)).toEqual({
      x: 150,
      y: 280 + GAP,
    });
  });

  it("si la barra inferior la tapa, va encima del marco (y de su asa de girar)", () => {
    const frame = { x: 100, y: 560, width: 200, height: 120 };
    expect(placeSelectionBar(frame, bar, area).y).toBe(560 - GAP - 40);
  });

  it("si no cabe ni debajo ni encima, se queda dentro de la zona libre", () => {
    const tall = { x: 100, y: 40, width: 200, height: 700 };
    expect(placeSelectionBar(tall, bar, area).y).toBe(700 - MARGIN - 40);
    const offScreenAbove = { x: 100, y: -300, width: 200, height: 100 };
    expect(placeSelectionBar(offScreenAbove, bar, area).y).toBe(60 + MARGIN);
  });

  it("no se sale por los lados", () => {
    const nearLeft = { x: -50, y: 200, width: 60, height: 60 };
    expect(placeSelectionBar(nearLeft, bar, area).x).toBe(MARGIN);
    const nearRight = { x: 380, y: 200, width: 60, height: 60 };
    expect(placeSelectionBar(nearRight, bar, area).x).toBe(400 - MARGIN - 100);
  });
});
