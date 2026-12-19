import { describe, expect, it } from "vitest";
import { PAPER_SIZE } from "./paperGrain";
import { createWatercolorFibers } from "./watercolorFibers";

describe("createWatercolorFibers", () => {
  it("son siempre las mismas, del tamaño del papel, y tocan poco papel", () => {
    const fibers = createWatercolorFibers();
    expect(fibers).toHaveLength(PAPER_SIZE * PAPER_SIZE);
    // Fijas: el trazo sale igual al repintarlo o al exportar.
    expect(createWatercolorFibers()).toEqual(fibers);
    expect(fibers.reduce((max, value) => Math.max(max, value), 0)).toBe(255);
    // Sutiles: casi todo el papel queda sin fibra.
    const touched = fibers.filter((value) => value > 0).length;
    expect(touched / fibers.length).toBeLessThan(0.2);
  });
});
