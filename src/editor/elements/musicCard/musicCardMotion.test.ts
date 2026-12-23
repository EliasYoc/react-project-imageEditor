import { describe, expect, it } from "vitest";
import {
  SLIDE_GAP,
  energyAt,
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

describe("energía de la música", () => {
  const clip = {
    start: 10,
    length: 15,
    peaks: new Float32Array(60).map((_, index) => (index === 22 ? 1 : 0.2)),
  };

  it("energyAt lee la onda en el segundo del archivo, desde el inicio del trozo", () => {
    expect(energyAt(clip, 1)).toBeCloseTo(1); // 10 + 1 = 11 s → medida 22.
    expect(energyAt(clip, 0.75)).toBeCloseTo(0.6); // Entre la 21 y la 22.
    expect(energyAt({ ...clip, peaks: null }, 1)).toBeCloseTo(0.8);
  });

  it("las barras de la Píldora no bajan de 0,25 y suben más con más energía", () => {
    for (let seconds = 0; seconds < 3; seconds += 0.05) {
      for (const level of eqBarHeights(1, seconds)) {
        expect(level).toBeGreaterThanOrEqual(0.25);
        expect(level).toBeLessThanOrEqual(1);
      }
      const loud = eqBarHeights(1, seconds);
      eqBarHeights(0, seconds).forEach((quiet, index) =>
        expect(quiet).toBeLessThanOrEqual(loud[index])
      );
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
