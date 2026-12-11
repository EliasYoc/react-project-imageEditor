import { describe, expect, it } from "vitest";
import { layoutAtlas } from "./gooeyAtlas";

const rect = (width: number, height: number) => ({ x: 0, y: 0, width, height });

describe("layoutAtlas", () => {
  it("coloca los trozos en filas, de izquierda a derecha, y salta los que no pintan nada", () => {
    expect(
      layoutAtlas([rect(60, 30), null, rect(50, 40), rect(70, 20)], 128)
    ).toEqual({
      // El tercero no cabe en la primera fila (60 + 50 + 70 > 128).
      slots: [{ x: 0, y: 0 }, null, { x: 60, y: 0 }, { x: 0, y: 40 }],
      width: 110,
      height: 60,
    });
  });

  it("null si un trozo es más ancho que el lado o no caben de alto", () => {
    expect(layoutAtlas([rect(129, 10)], 128)).toBeNull();
    expect(layoutAtlas([rect(100, 70), rect(100, 70)], 128)).toBeNull();
  });
});
