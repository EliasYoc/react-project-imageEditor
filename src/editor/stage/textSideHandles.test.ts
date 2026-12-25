import { describe, expect, it } from "vitest";
import {
  fitSideHandle,
  isSideAnchor,
  sideHandlePosition,
} from "./textSideHandles";

/** Un marco de 200 × 50 en (100, 100), sin girar. */
const box = (width = 200, x = 100, rotation = 0) => ({
  x,
  y: 100,
  width,
  height: 50,
  rotation,
});

// El texto mide 100 y se ve al doble: el marco mide 200.
const drag = {
  width: 100,
  limits: { min: 60, max: 150 },
  scale: 2,
};

describe("isSideAnchor", () => {
  it("solo las asas de los lados", () => {
    expect(isSideAnchor("middle-left")).toBe(true);
    expect(isSideAnchor("middle-right")).toBe(true);
    expect(isSideAnchor("top-left")).toBe(false);
    expect(isSideAnchor(null)).toBe(false);
  });
});

describe("fitSideHandle", () => {
  it("dentro de los límites, el marco sigue al puntero", () => {
    // El asa derecha, 40 px a la derecha: el texto, 20 más.
    const fit = fitSideHandle(box(), box(240), {
      ...drag,
      anchor: "middle-right",
    });
    expect(fit.width).toBe(120);
    expect(fit.box).toEqual(box(240));
  });

  it("al pasar del mínimo, el lado contrario no se mueve aunque el puntero cruce al otro lado", () => {
    // Konva da ancho negativo: el puntero pasó del lado izquierdo.
    const fit = fitSideHandle(box(), box(-50), {
      ...drag,
      anchor: "middle-right",
    });
    expect(fit.width).toBe(60);
    expect(fit.box).toEqual(box(120));
  });

  it("con el asa izquierda, el lado derecho se queda quieto, también girado", () => {
    const fit = fitSideHandle(box(), box(400, -100), {
      ...drag,
      anchor: "middle-left",
    });
    // Como mucho 150: el marco mide 300 y empieza 100 px antes.
    expect(fit.width).toBe(150);
    expect(fit.box).toEqual(box(300, 0));

    const turned = fitSideHandle(box(200, 100, Math.PI / 2), box(-50), {
      ...drag,
      anchor: "middle-left",
    });
    // Girado 90°, el marco va hacia abajo: encoge 80 px desde arriba.
    expect(turned.box.x).toBeCloseTo(100);
    expect(turned.box.y).toBeCloseTo(180);
    expect(turned.box.width).toBe(120);
  });
});

describe("sideHandlePosition", () => {
  const move = {
    start: { x: 10, y: 20 },
    startWidth: 100,
    width: 60,
    rotation: 0,
    scale: 2,
  };

  it("con el asa derecha, el texto no se mueve", () => {
    expect(sideHandlePosition({ ...move, anchor: "middle-right" })).toEqual({
      x: 10,
      y: 20,
    });
  });

  it("con el asa izquierda, se mueve lo que cambia su ancho, a lo largo de su giro", () => {
    expect(sideHandlePosition({ ...move, anchor: "middle-left" })).toEqual({
      x: 90,
      y: 20,
    });
    const turned = sideHandlePosition({
      ...move,
      anchor: "middle-left",
      rotation: 90,
    });
    expect(turned.x).toBeCloseTo(10);
    expect(turned.y).toBeCloseTo(100);
  });
});
