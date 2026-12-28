import { describe, expect, it } from "vitest";
import { drawWave } from "./drawWave";
import { NO_COVER_COLORS, musicCardPalette } from "./musicCardPalette";

/** Un lienzo que apunta los textos, con números de distinto ancho. */
const fakeContext = () => {
  const texts: string[] = [];
  const canvas: Record<string, unknown> = {
    measureText: (text: string) => ({
      width: [...text].reduce((sum, char) => sum + (char === "1" ? 5 : 7.6), 0),
    }),
    fillText: (text: string) => texts.push(text),
  };
  const context = new Proxy(canvas, {
    get: (target, key: string) =>
      key in target ? target[key] : () => ({ addColorStop: () => {} }),
  }) as unknown as CanvasRenderingContext2D;
  return { context, texts };
};

describe("drawWave", () => {
  it("los minutos nunca se deslizan, dure lo que dure el trozo", () => {
    for (const length of [15, 28.4, 60]) {
      for (let seconds = 0; seconds < length; seconds++) {
        const { context, texts } = fakeContext();
        const isSliding = drawWave(context, {
          title: "Marea",
          artist: null,
          cover: null,
          tone: "light",
          palette: musicCardPalette(
            { tone: "light", color: 0 },
            NO_COVER_COLORS
          ),
          clip: { start: 0, length, peaks: null, bandLevels: null },
          seconds,
        });
        expect(isSliding).toBe(false);
        // Un texto que se desliza se pinta dos veces: él y su copia.
        expect(texts.filter((text) => text.includes(":"))).toHaveLength(1);
      }
    }
  });
});
