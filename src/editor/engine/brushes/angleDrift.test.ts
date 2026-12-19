import { describe, expect, it } from "vitest";
import { driftAngle, type AngleDrift } from "./angleDrift";

const DRIFT: AngleDrift = { amount: 0.6, length: 1.5 };
const BRUSH_SIZE = 40;

/** El giro cada `step` píxeles, a lo largo de `sizes` tamaños del pincel. */
const anglesAlong = (seed: number, step: number, sizes = 30) =>
  Array.from({ length: Math.round((sizes * BRUSH_SIZE) / step) }, (_, index) =>
    driftAngle(DRIFT, seed, index * step, BRUSH_SIZE)
  );

describe("driftAngle (el giro graduado de la punta)", () => {
  it("cada trazo empieza girado de otra forma; la misma semilla, igual", () => {
    const starts = [1, 2, 3, 4, 5].map((seed) =>
      driftAngle(DRIFT, seed, 0, BRUSH_SIZE)
    );
    expect(new Set(starts).size).toBe(starts.length);
    expect(driftAngle(DRIFT, 3, 250, BRUSH_SIZE)).toBe(
      driftAngle(DRIFT, 3, 250, BRUSH_SIZE)
    );
  });

  it("se aparta del giro inicial, como mucho, `amount` × media vuelta, y llega a apartarse", () => {
    const angles = anglesAlong(7, 2);
    const start = angles[0];
    const apart = angles.map((angle) => Math.abs(angle - start));
    // Del primer tramo al último hay dos valores al azar: hasta el doble.
    expect(Math.max(...apart)).toBeLessThanOrEqual(2 * DRIFT.amount * Math.PI);
    expect(Math.max(...apart)).toBeGreaterThan(0.3 * DRIFT.amount * Math.PI);
  });

  it("gira sin saltos: en un píxel cambia poco", () => {
    const angles = anglesAlong(11, 1);
    // La mezcla suave (smoothstep) cambia como mucho 1,5 veces más rápido
    // que una recta, y de un tramo al siguiente hay como mucho 2 × amount.
    const maxPerPixel =
      (1.5 * 2 * DRIFT.amount * Math.PI) / (DRIFT.length * BRUSH_SIZE);
    for (let index = 1; index < angles.length; index++) {
      expect(Math.abs(angles[index] - angles[index - 1])).toBeLessThanOrEqual(
        maxPerPixel + 1e-9
      );
    }
  });

  it("mide en tamaños del pincel: con el doble de pincel, el mismo giro al doble de distancia", () => {
    expect(driftAngle(DRIFT, 5, 300, 2 * BRUSH_SIZE)).toBeCloseTo(
      driftAngle(DRIFT, 5, 150, BRUSH_SIZE)
    );
  });
});
