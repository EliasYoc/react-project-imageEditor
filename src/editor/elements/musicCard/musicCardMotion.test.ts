import { describe, expect, it } from "vitest";
import { BAND_COUNT, BAND_RATE } from "../../../lib/audio/bandLevels";
import {
  SLIDE_GAP,
  eqBarHeights,
  slideOffset,
  waveBars,
} from "./musicCardMotion";

describe("slideOffset", () => {
  it("un texto que cabe no se mueve", () => {
    expect(slideOffset(100, 100, 3)).toBe(0);
    expect(slideOffset(80, 100, 7.2)).toBe(0);
  });

  it("uno que no cabe espera, avanza y vuelve a empezar sin saltos", () => {
    const textWidth = 160;
    // Recorre el texto y el hueco a 40 unidades por segundo, tras 1,5 s quieto.
    const loop = 1.5 + (textWidth + SLIDE_GAP) / 40;
    expect(slideOffset(textWidth, 100, 0)).toBe(0);
    expect(slideOffset(textWidth, 100, 1.5)).toBe(0);
    expect(slideOffset(textWidth, 100, 2.5)).toBeCloseTo(40);
    // Justo antes de volver, la copia está donde empezó el texto.
    expect(slideOffset(textWidth, 100, loop - 1e-6)).toBeCloseTo(
      textWidth + SLIDE_GAP
    );
    expect(slideOffset(textWidth, 100, loop + 2.5)).toBeCloseTo(40);
  });
});

describe("barras de la tarjeta", () => {
  const clip = {
    start: 10,
    length: 15,
    peaks: new Float32Array(60).map((_, index) => (index === 22 ? 1 : 0.2)),
    // En el segundo 11 del archivo solo suenan los graves.
    bandLevels: new Uint8Array(30 * BAND_RATE * BAND_COUNT).map((_, index) =>
      index === 11 * BAND_RATE * BAND_COUNT ? 255 : 0
    ),
  };

  it("las barras de la Píldora suben con lo que suena en ese segundo del trozo", () => {
    const hit = eqBarHeights(clip, 1 + 0.5 / BAND_RATE); // 10 + 1 = 11 s.
    expect(hit[0]).toBeCloseTo(1);
    expect(hit.slice(1)).toEqual([0.18, 0.18, 0.18]);
    expect(eqBarHeights(clip, 3)).toEqual([0.18, 0.18, 0.18, 0.18]);
  });

  it("mientras se lee la canción, las barras se mueven solas", () => {
    const reading = { ...clip, bandLevels: null };
    expect(eqBarHeights(reading, 0.5)).not.toEqual(eqBarHeights(reading, 0.8));
    for (const height of eqBarHeights(reading, 0.5)) {
      expect(height).toBeGreaterThanOrEqual(0.18);
      expect(height).toBeLessThanOrEqual(1);
    }
  });

  it("waveBars reparte el trozo en barras con su energía más alta", () => {
    const bars = waveBars(clip, 15); // Una barra por segundo del trozo.
    expect(bars).toHaveLength(15);
    expect(bars[1]).toBeCloseTo(1);
    expect(bars[5]).toBeCloseTo(0.2);
    expect(waveBars({ ...clip, peaks: null }, 4)).toEqual([0.3, 0.3, 0.3, 0.3]);
  });
});
