import { describe, expect, it } from "vitest";
import type { Gradient, MeshGradient } from "../../model/types";
import { gradientToCss, meshToCss } from "./css";
import {
  conicStartAngle,
  linearGradientLine,
  radialGradientEllipse,
} from "./geometry";
import { GAUSSIAN_BLUR, blobProfile } from "./mesh";
import { STILL_MOTION } from "./meshMotion";
import { paintFill } from "./paintFill";
import { GRADIENT_PRESETS } from "./presets";
import {
  MAX_STOPS,
  MIN_STOPS,
  addStop,
  colorAt,
  conicStops,
  moveStop,
  removeStop,
  setStopColor,
} from "./stops";

const close = (actual: number, expected: number) =>
  expect(actual).toBeCloseTo(expected, 6);

const twoStops = (): Gradient => ({
  type: "linear",
  angle: 90,
  center: { x: 0.5, y: 0.5 },
  stops: [
    { id: "a", color: { r: 0, g: 0, b: 0, a: 1 }, offset: 0 },
    { id: "b", color: { r: 200, g: 100, b: 50, a: 0 }, offset: 1 },
  ],
});

const twoBlobs = (): MeshGradient => ({
  base: { r: 10, g: 20, b: 30, a: 1 },
  blobs: [
    {
      id: "a",
      color: { r: 255, g: 0, b: 0, a: 1 },
      center: { x: 0, y: 0 },
      size: 0.1,
      intensity: 0.8,
      speed: 0.5,
      travel: 0.5,
    },
    {
      id: "b",
      color: { r: 0, g: 0, b: 255, a: 1 },
      center: { x: 0.75, y: 0.5 },
      size: 0.1,
      intensity: 0.8,
      speed: 0.5,
      travel: 0.5,
    },
  ],
  blur: GAUSSIAN_BLUR,
  grain: 0,
  motion: STILL_MOTION,
});

describe("geometría de CSS", () => {
  it("lineal 90°: de izquierda a derecha por el centro", () => {
    const line = linearGradientLine(90, { width: 200, height: 100 });
    close(line.x0, 0);
    close(line.y0, 50);
    close(line.x1, 200);
    close(line.y1, 50);
  });

  it("lineal 180° (el de CSS por defecto): de arriba a abajo", () => {
    const line = linearGradientLine(180, { width: 200, height: 100 });
    close(line.x0, 100);
    close(line.y0, 0);
    close(line.y1, 100);
  });

  it("lineal 45° en un cuadrado: la línea mide el lado × √2 (llega a las esquinas)", () => {
    const line = linearGradientLine(45, { width: 100, height: 100 });
    close(Math.hypot(line.x1 - line.x0, line.y1 - line.y0), 100 * Math.SQRT2);
    // Va de abajo a la izquierda hacia arriba a la derecha.
    close(line.x0, 0);
    close(line.y0, 100);
    close(line.x1, 100);
    close(line.y1, 0);
  });

  it("radial: elipse farthest-corner (farthest-side × √2) en el centro elegido", () => {
    expect(
      radialGradientEllipse({ x: 0.5, y: 0.5 }, { width: 200, height: 100 })
    ).toEqual({
      cx: 100,
      cy: 50,
      rx: 100 * Math.SQRT2,
      ry: 50 * Math.SQRT2,
    });
    const offCenter = radialGradientEllipse(
      { x: 0.25, y: 0 },
      { width: 200, height: 100 }
    );
    close(offCenter.rx, 150 * Math.SQRT2);
    close(offCenter.ry, 100 * Math.SQRT2);
  });

  it("radial en círculo: el radio llega a la esquina más lejana (circle farthest-corner)", () => {
    const circle = radialGradientEllipse(
      { x: 0.25, y: 0 },
      { width: 200, height: 100 },
      "circle"
    );
    expect(circle).toMatchObject({ cx: 50, cy: 0 });
    close(circle.rx, Math.hypot(150, 100));
    close(circle.ry, circle.rx);
    // En CSS, el círculo sale de la forma del degradado; el óvalo, si no la tiene.
    const gradient = { ...twoStops(), type: "radial" as const };
    expect(gradientToCss({ ...gradient, radialShape: "circle" })).toMatch(
      /^radial-gradient\(circle farthest-corner at 50% 50%/
    );
    expect(gradientToCss(gradient)).toMatch(/^radial-gradient\(ellipse /);
  });

  it("cónico: 0° de CSS (arriba) es −90° en canvas", () => {
    close(conicStartAngle(0), -Math.PI / 2);
    close(conicStartAngle(90), 0);
  });
});

describe("paradas", () => {
  it("colorAt interpola entre las paradas (también la transparencia)", () => {
    expect(colorAt(twoStops().stops, 0.5)).toEqual({
      r: 100,
      g: 50,
      b: 25,
      a: 0.5,
    });
    expect(colorAt(twoStops().stops, -1)).toEqual({ r: 0, g: 0, b: 0, a: 1 });
  });

  it("addStop añade el color que ya había en ese punto", () => {
    const next = addStop(twoStops(), 0.25, "nueva");
    expect(next.stops.find((stop) => stop.id === "nueva")).toEqual({
      id: "nueva",
      offset: 0.25,
      color: { r: 50, g: 25, b: 13, a: 0.75 },
    });
  });

  it(`como máximo ${MAX_STOPS} y como mínimo ${MIN_STOPS} paradas`, () => {
    let gradient = twoStops();
    for (let i = 0; i < 10; i++) gradient = addStop(gradient, i / 10);
    expect(gradient.stops).toHaveLength(MAX_STOPS);

    let small = twoStops();
    small = removeStop(small, "a");
    expect(small.stops).toHaveLength(MIN_STOPS);
  });

  it("moveStop limita la posición a 0–1 y setStopColor cambia solo esa parada", () => {
    const moved = moveStop(twoStops(), "a", 1.4);
    expect(moved.stops[0].offset).toBe(1);
    const recolored = setStopColor(twoStops(), "b", { r: 1, g: 2, b: 3, a: 1 });
    expect(recolored.stops[1].color).toEqual({ r: 1, g: 2, b: 3, a: 1 });
    expect(recolored.stops[0].color).toEqual(twoStops().stops[0].color);
  });
});

describe("paradas del cónico", () => {
  const RED = { r: 255, g: 0, b: 0, a: 1 };
  const BLUE = { r: 0, g: 0, b: 255, a: 1 };
  /** Rojo en el 20 % y azul en el 80 %, al revés de como se guardan. */
  const conic = (patch: Partial<Gradient> = {}): Gradient => ({
    type: "conic",
    angle: 0,
    center: { x: 0.5, y: 0.5 },
    stops: [
      { id: "b", color: BLUE, offset: 0.8 },
      { id: "a", color: RED, offset: 0.2 },
    ],
    ...patch,
  });
  /** Cada parada como "posición color", para leer el resultado de un vistazo. */
  const summary = (gradient: Gradient) =>
    conicStops(gradient).map(
      ({ offset, color }) =>
        `${+offset.toFixed(3)} ${color === RED ? "rojo" : "azul"}`
    );

  it("una vuelta: en orden y con los colores hasta 0 y 1 (como en CSS)", () => {
    expect(summary(conic())).toEqual([
      "0 rojo",
      "0.2 rojo",
      "0.8 azul",
      "1 azul",
    ]);
  });

  it("repeticiones: cada copia es la vuelta entera, encogida", () => {
    expect(summary(conic({ repetitions: 2 }))).toEqual([
      ...["0 rojo", "0.1 rojo", "0.4 azul", "0.5 azul"],
      ...["0.5 rojo", "0.6 rojo", "0.9 azul", "1 azul"],
    ]);
  });

  it("bordes duros: cada color hasta la mitad del camino a la siguiente parada", () => {
    expect(summary(conic({ hasHardEdges: true }))).toEqual([
      ...["0 rojo", "0.5 rojo"],
      ...["0.5 azul", "1 azul"],
    ]);
    // Con las paradas en 0 y en 1, el último color no desaparece.
    const atEnds = conic({
      hasHardEdges: true,
      stops: [
        { id: "a", color: RED, offset: 0 },
        { id: "b", color: BLUE, offset: 1 },
      ],
    });
    expect(summary(atEnds)).toEqual([
      "0 rojo",
      "0.5 rojo",
      "0.5 azul",
      "1 azul",
    ]);
  });

  it("bordes duros y repeticiones: cada copia, con sus cortes", () => {
    expect(summary(conic({ hasHardEdges: true, repetitions: 2 }))).toEqual([
      ...["0 rojo", "0.25 rojo", "0.25 azul", "0.5 azul"],
      ...["0.5 rojo", "0.75 rojo", "0.75 azul", "1 azul"],
    ]);
  });

  it("espejo: la vuelta va y vuelve, y acaba en el primer color", () => {
    expect(summary(conic({ isMirrored: true }))).toEqual([
      ...["0 rojo", "0.1 rojo", "0.4 azul", "0.5 azul"],
      ...["0.5 azul", "0.6 azul", "0.9 rojo", "1 rojo"],
    ]);
  });

  it("espejo con bordes duros: los cortes de la vuelta de regreso, en orden", () => {
    expect(summary(conic({ isMirrored: true, hasHardEdges: true }))).toEqual([
      ...["0 rojo", "0.25 rojo", "0.25 azul", "0.5 azul"],
      ...["0.5 azul", "0.75 azul", "0.75 rojo", "1 rojo"],
    ]);
  });
});

describe("paintFill", () => {
  /** Contexto falso que registra qué degradado se crea y sus paradas. */
  const createContext = () => {
    const calls: unknown[][] = [];
    const gradient = {
      addColorStop: (...args: unknown[]) => calls.push(["stop", ...args]),
    };
    const ctx = {
      calls,
      fillStyle: null as unknown,
      save: () => {},
      restore: () => {},
      translate: (...args: unknown[]) => calls.push(["translate", ...args]),
      scale: (...args: unknown[]) => calls.push(["scale", ...args]),
      fillRect: (...args: unknown[]) => calls.push(["fillRect", ...args]),
      createLinearGradient: (...args: unknown[]) => {
        calls.push(["linear", ...args]);
        return gradient;
      },
      createRadialGradient: (...args: unknown[]) => {
        calls.push(["radial", ...args]);
        return gradient;
      },
    };
    return ctx;
  };

  it("color sólido: un rectángulo del tamaño indicado", () => {
    const ctx = createContext();
    paintFill(
      ctx as unknown as CanvasRenderingContext2D,
      { kind: "color", color: { r: 1, g: 2, b: 3, a: 1 } },
      { width: 40, height: 30 },
      0,
      null
    );
    expect(ctx.fillStyle).toBe("rgba(1, 2, 3, 1)");
    expect(ctx.calls).toEqual([["fillRect", 0, 0, 40, 30]]);
  });

  it("lineal: usa la línea de CSS y las paradas en orden", () => {
    const ctx = createContext();
    const gradient = twoStops();
    gradient.stops.reverse();
    paintFill(
      ctx as unknown as CanvasRenderingContext2D,
      { kind: "gradient", gradient },
      { width: 200, height: 100 },
      0,
      null
    );
    const [name, ...line] = ctx.calls[0] as [string, ...number[]];
    expect(name).toBe("linear");
    [0, 50, 200, 50].forEach((value, index) => close(line[index], value));
    expect(
      ctx.calls.filter(([name]) => name === "stop").map(([, offset]) => offset)
    ).toEqual([0, 1]);
  });

  it("radial: elipse con escala en y y relleno que cubre todo el lienzo", () => {
    const ctx = createContext();
    paintFill(
      ctx as unknown as CanvasRenderingContext2D,
      { kind: "gradient", gradient: { ...twoStops(), type: "radial" } },
      { width: 200, height: 100 },
      0,
      null
    );
    expect(ctx.calls[0]).toEqual(["translate", 100, 50]);
    expect(ctx.calls[1]).toEqual(["scale", 1, 0.5]);
    expect(ctx.calls[2]).toEqual(["radial", 0, 0, 0, 0, 0, 100 * Math.SQRT2]);
    expect(ctx.calls.at(-1)).toEqual(["fillRect", -100, -100, 200, 200]);
  });

  it("radial en círculo: sin escala en y, con el radio hasta la esquina", () => {
    const ctx = createContext();
    paintFill(
      ctx as unknown as CanvasRenderingContext2D,
      {
        kind: "gradient",
        gradient: { ...twoStops(), type: "radial", radialShape: "circle" },
      },
      { width: 200, height: 100 },
      0,
      null
    );
    const radius = Math.hypot(100, 50);
    expect(ctx.calls[1]).toEqual(["scale", 1, 1]);
    expect(ctx.calls[2]).toEqual(["radial", 0, 0, 0, 0, 0, radius]);
  });

  it("manchas: la base y un radial por mancha, solo en su cuadrado", () => {
    const ctx = createContext();
    const mesh = twoBlobs();
    paintFill(
      ctx as unknown as CanvasRenderingContext2D,
      { kind: "mesh", mesh },
      { width: 200, height: 100 },
      0,
      null
    );
    expect(ctx.calls[0]).toEqual(["fillRect", 0, 0, 200, 100]);
    // Las manchas en orden, con el radio medido sobre el lado mayor.
    const radials = ctx.calls.filter(([name]) => name === "radial");
    const radius = blobProfile(mesh.blobs[0], mesh.blur)!.radius * 200;
    expect(radials).toEqual([
      ["radial", 0, 0, 0, 0, 0, radius],
      ["radial", 150, 50, 0, 150, 50, radius],
    ]);
    // La primera está en la esquina: su cuadrado se recorta al lienzo.
    expect(ctx.calls).toContainEqual(["fillRect", 0, 0, radius, radius]);
  });
});

describe("meshToCss", () => {
  it("una elipse por mancha (un círculo en la caja del documento), al revés, y la base al final", () => {
    const mesh = twoBlobs();
    const css = meshToCss(mesh, { width: 200, height: 100 });
    const layers = css.split(/, (?=radial|linear)/);
    expect(layers).toHaveLength(3);
    const radius = blobProfile(mesh.blobs[0], mesh.blur)!.radius * 200;
    const rx = +((radius / 200) * 100).toFixed(2);
    const ry = +((radius / 100) * 100).toFixed(2);
    expect(layers[0]).toMatch(
      `radial-gradient(${rx}% ${ry}% at 75% 50%, rgba(0, 0, 255, 0.8) 0%,`
    );
    expect(layers[1]).toMatch(`radial-gradient(${rx}% ${ry}% at 0% 0%, `);
    expect(layers[2]).toBe(
      "linear-gradient(rgba(10, 20, 30, 1), rgba(10, 20, 30, 1))"
    );
  });
});

describe("presets", () => {
  it("todos tienen al menos 2 paradas dentro de 0–1", () => {
    for (const { gradient } of GRADIENT_PRESETS) {
      expect(gradient.stops.length).toBeGreaterThanOrEqual(2);
      for (const stop of gradient.stops) {
        expect(stop.offset).toBeGreaterThanOrEqual(0);
        expect(stop.offset).toBeLessThanOrEqual(1);
      }
    }
  });
});
