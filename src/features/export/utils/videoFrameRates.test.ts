import { describe, expect, it } from "vitest";
import { videoFrameRates, videoOutputFrameRate } from "./videoFrameRates";

describe("videoFrameRates", () => {
  it("con 30 fps o menos, solo los del original", () => {
    expect(videoFrameRates(24)).toEqual([24]);
    expect(videoFrameRates(29.97)).toEqual([30]);
    expect(videoFrameRates(30)).toEqual([30]);
  });

  it("entre 30 y 60, 30 y los del original", () => {
    expect(videoFrameRates(40)).toEqual([30, 40]);
    expect(videoFrameRates(59.94)).toEqual([30, 60]);
  });

  it("con más de 60, 30 y 60", () => {
    expect(videoFrameRates(120)).toEqual([30, 60]);
  });

  it("nunca ofrece 0 fps, aunque el original vaya a menos de uno", () => {
    expect(videoFrameRates(0.2)).toEqual([1]);
  });
});

describe("videoOutputFrameRate", () => {
  it("la opción del original deja sus fotogramas tal cual", () => {
    expect(videoOutputFrameRate(30, 29.97)).toBeNull();
    expect(videoOutputFrameRate(40, 40)).toBeNull();
    expect(videoOutputFrameRate(60, 59.94)).toBeNull();
  });

  it("una opción por debajo del original fija ese ritmo", () => {
    expect(videoOutputFrameRate(30, 59.94)).toBe(30);
    expect(videoOutputFrameRate(30, 40)).toBe(30);
    expect(videoOutputFrameRate(60, 120)).toBe(60);
  });
});
