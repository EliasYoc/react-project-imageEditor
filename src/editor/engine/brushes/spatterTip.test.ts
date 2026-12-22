import { describe, expect, it } from "vitest";
import { SPATTER_VARIANTS, spatterDrops } from "./spatterTip";

const largest = (size: number) =>
  Math.max(
    ...Array.from({ length: SPATTER_VARIANTS }, (_, variant) =>
      spatterDrops(size, variant).map(({ radius }) => radius)
    ).flat()
  );

describe("spatterDrops (gotas del Spray)", () => {
  it("ninguna sale del círculo del pincel, y se juntan en el centro", () => {
    for (const size of [1, 20, 80, 200]) {
      const reaches = spatterDrops(size, 0).map(({ x, y, radius }) =>
        // Con un pincel de 1 px, hasta la gota más pequeña casi lo llena.
        Math.max(0, Math.hypot(x, y) + radius)
      );
      expect(Math.max(...reaches)).toBeLessThanOrEqual(size / 2 + 1e-9);
    }
    // En la mitad de dentro cae más de la mitad: si se repartieran por igual,
    // solo caería la cuarta parte.
    const drops = spatterDrops(200, 1);
    const inner = drops.filter(({ x, y }) => Math.hypot(x, y) < 50);
    expect(inner.length / drops.length).toBeGreaterThan(0.5);
  });

  it("un pincel 4 veces más grande deja gotas el doble de grandes, y 4 veces más", () => {
    expect(largest(200) / largest(50)).toBeCloseTo(2, 0);
    expect(spatterDrops(200, 0).length / spatterDrops(50, 0).length).toBe(4);
  });

  it("la misma salpicadura sale siempre igual; otra, distinta", () => {
    expect(spatterDrops(80, 2)).toEqual(spatterDrops(80, 2));
    expect(spatterDrops(80, 2)).not.toEqual(spatterDrops(80, 1));
  });
});
