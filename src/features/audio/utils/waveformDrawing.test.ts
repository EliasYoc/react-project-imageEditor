import { describe, expect, it } from "vitest";
import { MAX_CLIP_SECONDS } from "../../../editor/model/audioClip";
import { MAX_WINDOW_WIDTH, trimmerScale } from "./waveformDrawing";

describe("trimmerScale", () => {
  it("el trozo más largo que se puede elegir cabe siempre en la ventana", () => {
    for (const duration of [16, 28, 45, 60, 61, 240, 1200]) {
      const longest = Math.min(MAX_CLIP_SECONDS, duration);
      expect(longest * trimmerScale(duration)).toBeLessThanOrEqual(
        MAX_WINDOW_WIDTH
      );
    }
    expect(MAX_CLIP_SECONDS * trimmerScale(240)).toBe(MAX_WINDOW_WIDTH);
  });

  it("un audio corto no se estira: una barra por cada tramo de la onda", () => {
    expect(trimmerScale(16)).toBe(8);
    expect(trimmerScale(30)).toBe(8);
  });
});
