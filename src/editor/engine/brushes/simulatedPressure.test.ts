import { describe, expect, it } from "vitest";
import { createPressureSimulator } from "./simulatedPressure";

/**
 * Presión después de `durationMs` moviendo el puntero en línea recta a
 * `speed` px/s en la pantalla, con un evento cada `intervalMs`.
 */
const pressureAfter = (
  speed: number,
  { intervalMs = 16, durationMs = 300, viewScale = 1 } = {}
) => {
  const simulate = createPressureSimulator();
  let pressure = 0;
  for (let time = 0; time <= durationMs; time += intervalMs) {
    const onScreen = (speed * time) / 1000;
    pressure = simulate({ x: onScreen / viewScale, y: 0 }, time, viewScale);
  }
  return pressure;
};

describe("createPressureSimulator (presión del dedo y del ratón)", () => {
  it("despacio da más presión que deprisa, y el trazo empieza claro", () => {
    const first = createPressureSimulator()({ x: 0, y: 0 }, 0, 1);
    const slow = pressureAfter(100);
    const fast = pressureAfter(1500);
    expect(slow).toBeGreaterThan(0.8);
    expect(fast).toBeLessThan(0.4);
    expect(first).toBeLessThan(fast);
  });

  it("a la misma velocidad en la pantalla, la misma presión con cualquier frecuencia de eventos o zoom", () => {
    const reference = pressureAfter(500);
    expect(pressureAfter(500, { intervalMs: 4 })).toBeCloseTo(reference, 2);
    expect(pressureAfter(500, { viewScale: 0.25 })).toBeCloseTo(reference, 2);
  });
});
