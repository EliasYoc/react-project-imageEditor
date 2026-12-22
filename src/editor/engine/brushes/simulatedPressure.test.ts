import { describe, expect, it } from "vitest";
import type { BrushPresetId } from "../../model/types";
import { createPressureSimulator } from "./simulatedPressure";

const simulatorOf = (brush: BrushPresetId) => {
  const simulate = createPressureSimulator(brush);
  if (!simulate) throw new Error(`«${brush}» no simula la presión`);
  return simulate;
};

/**
 * Presión después de `durationMs` moviendo el puntero en línea recta a
 * `speed` px/s en la pantalla, con un evento cada `intervalMs`.
 */
const pressureAfter = (
  brush: BrushPresetId,
  speed: number,
  { intervalMs = 16, durationMs = 300, viewScale = 1 } = {}
) => {
  const simulate = simulatorOf(brush);
  let pressure = 0;
  for (let time = 0; time <= durationMs; time += intervalMs) {
    const onScreen = (speed * time) / 1000;
    pressure = simulate({ x: onScreen / viewScale, y: 0 }, time, viewScale);
  }
  return pressure;
};

describe("createPressureSimulator (presión del dedo y del ratón)", () => {
  it("despacio da más presión que deprisa", () => {
    for (const brush of ["graphite", "pen"] as const) {
      expect(pressureAfter(brush, 100)).toBeGreaterThan(0.8);
      expect(pressureAfter(brush, 1500)).toBeLessThan(0.4);
    }
  });

  it("a la misma velocidad en la pantalla, la misma presión con cualquier frecuencia de eventos o zoom", () => {
    for (const brush of ["graphite", "pen"] as const) {
      const reference = pressureAfter(brush, 500);
      const same = (options: Parameters<typeof pressureAfter>[2]) =>
        expect(pressureAfter(brush, 500, options)).toBeCloseTo(reference, 2);
      same({ intervalMs: 4 });
      same({ viewScale: 0.25 });
    }
  });

  it("el lápiz empieza claro; la tinta, con la presión que da su tamaño", () => {
    const start = (brush: BrushPresetId) =>
      simulatorOf(brush)({ x: 0, y: 0 }, 0, 1);
    expect(start("graphite")).toBeLessThan(0.3);
    expect(start("pen")).toBeCloseTo(0.5, 2);
  });

  it("pararse a mitad de un trazo de tinta no cambia de golpe su grosor", () => {
    const simulate = simulatorOf("pen");
    let before = 0;
    for (let time = 0; time <= 300; time += 8) {
      before = simulate({ x: time / 2, y: 0 }, time, 1);
    }
    const after = simulate({ x: 153, y: 0 }, 1300, 1);
    expect(after - before).toBeLessThan(0.2);
  });

  it("los demás no la simulan: su trazo sale igual a cualquier velocidad", () => {
    for (const brush of ["marker", "airbrush", "pencil", "chalk"] as const) {
      expect(createPressureSimulator(brush)).toBeNull();
    }
  });
});
