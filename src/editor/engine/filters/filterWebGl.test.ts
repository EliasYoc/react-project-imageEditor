import { describe, expect, it } from "vitest";
import { cloudLayersSize } from "./filterWebGl";

describe("cloudLayersSize", () => {
  it("las nubes se pintan como mucho a 600 de ancho, con las proporciones de la foto", () => {
    expect(cloudLayersSize({ width: 1920, height: 1080 })).toEqual({
      width: 600,
      height: 338,
    });
    expect(cloudLayersSize({ width: 1080, height: 1920 })).toEqual({
      width: 600,
      height: 1067,
    });
    // Las miniaturas, más pequeñas, no se reducen.
    expect(cloudLayersSize({ width: 240, height: 160 })).toEqual({
      width: 240,
      height: 160,
    });
    // Una franja muy apaisada sigue teniendo al menos una fila.
    expect(cloudLayersSize({ width: 4096, height: 2 })).toEqual({
      width: 600,
      height: 1,
    });
  });
});
