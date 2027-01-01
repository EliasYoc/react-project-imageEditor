import { describe, expect, it } from "vitest";
import { gainAt, gainEnvelope } from "./gainEnvelope";

describe("gainEnvelope", () => {
  it("sin fundidos, el volumen se queda igual todo el trozo", () => {
    expect(
      gainEnvelope({ length: 15, volume: 0.5, fadeIn: 0, fadeOut: 0 })
    ).toEqual([{ time: 0, value: 0.5 }]);
  });

  it("sube al empezar y baja a 0 en el último segundo", () => {
    expect(
      gainEnvelope({ length: 15, volume: 0.8, fadeIn: 0.01, fadeOut: 1 })
    ).toEqual([
      { time: 0, value: 0 },
      { time: 0.01, value: 0.8 },
      { time: 14, value: 0.8 },
      { time: 15, value: 0 },
    ]);
  });
});

it("gainAt da el volumen en cualquier momento, también a media subida o bajada", () => {
  const points = gainEnvelope({
    length: 10,
    volume: 0.8,
    fadeIn: 0.01,
    fadeOut: 1,
  });
  expect(gainAt(points, 0)).toBe(0);
  expect(gainAt(points, 0.005)).toBeCloseTo(0.4);
  expect(gainAt(points, 5)).toBe(0.8);
  expect(gainAt(points, 9.5)).toBeCloseTo(0.4);
  expect(gainAt(points, 12)).toBe(0);
});
