import { expect, it } from "vitest";
import { limitPeaks } from "./limitPeaks";

it("deja igual lo que cabe y baja los picos sin pasar de 1, en orden", () => {
  const samples = new Float32Array([0, 0.5, -0.75, 0.9, -1.2, 2]);
  limitPeaks(samples);
  expect([...samples.slice(0, 3)]).toEqual([0, 0.5, -0.75]);
  const [loud, louder, loudest] = [...samples.slice(3)].map(Math.abs);
  expect(loud).toBeGreaterThan(0.8);
  expect(louder).toBeGreaterThan(loud);
  expect(loudest).toBeGreaterThanOrEqual(louder);
  expect(loudest).toBeLessThanOrEqual(1);
  expect(samples[4]).toBeLessThan(0);
});
