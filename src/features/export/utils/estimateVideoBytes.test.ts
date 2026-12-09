import { describe, expect, it } from "vitest";
import { estimateVideoBytes } from "./estimateVideoBytes";

const MB = 1_000_000;

describe("lo que puede ocupar un video exportado", () => {
  it("en Full HD, un poco más de los ~47 MB por minuto que se miden, con margen", () => {
    const perMinute = estimateVideoBytes({ width: 1920, height: 1080 }, 60);
    expect(perMinute).toBeGreaterThan(47 * MB);
    expect(perMinute).toBeLessThan(80 * MB);
  });

  it("crece con la duración y con el tamaño", () => {
    const hd = { width: 1280, height: 720 };
    expect(
      estimateVideoBytes(hd, 600) / estimateVideoBytes(hd, 60)
    ).toBeCloseTo(10, 5);
    expect(estimateVideoBytes(hd, 60)).toBeLessThan(
      estimateVideoBytes({ width: 1920, height: 1080 }, 60)
    );
  });
});
