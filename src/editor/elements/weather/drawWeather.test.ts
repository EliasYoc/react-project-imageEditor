import { describe, expect, it } from "vitest";
import { createWeatherElement } from "../../model/factories";
import {
  drawWeatherTemperature,
  sceneSide,
  temperatureFit,
} from "./drawWeather";
import { WEATHER_DESIGNS, WEATHER_LOOKS } from "./weatherDesigns";
import { WEATHER_SHADER_DESIGNS } from "./weatherShader";

describe("dibujo del clima", () => {
  it("sin temperatura (el campo vacío) no escribe nada, ni la unidad", () => {
    const weather = {
      ...createWeatherElement({
        id: "clima",
        zIndex: 0,
        center: { x: 0, y: 0 },
        scale: 1,
        unit: "C",
      }),
      typed: null,
    };
    // Un canvas que falla si se toca: no se escribe nada en él.
    const untouchable = new Proxy({} as CanvasRenderingContext2D, {
      get: (_, property) => {
        throw new Error(`ctx.${String(property)}`);
      },
    });
    expect(() => drawWeatherTemperature(untouchable, weather)).not.toThrow();
  });

  it("los 8 diseños tienen su aspecto y su número en el shader, sin repetir", () => {
    expect(WEATHER_DESIGNS).toHaveLength(8);
    expect([...WEATHER_DESIGNS].sort()).toEqual(
      Object.keys(WEATHER_LOOKS).sort()
    );
    const numbers = WEATHER_DESIGNS.map(
      (design) => WEATHER_SHADER_DESIGNS[design]
    );
    expect([...numbers].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it("la escena se pinta al escalón que llega al tamaño con que se ve, sin pasar del máximo", () => {
    // 200 unidades a 1 píxel por unidad: 200 px → el escalón de 256.
    expect(sceneSide(1, 1024)).toBe(256);
    expect(sceneSide(0.2, 1024)).toBe(64);
    expect(sceneSide(2.56, 1024)).toBe(512);
    expect(sceneSide(4, 1024)).toBe(1024);
    expect(sceneSide(30, 1024)).toBe(1024);
    expect(sceneSide(30, 2048)).toBe(2048);
  });

  it("una temperatura larga se encoge para caber entre los márgenes; una corta no", () => {
    expect(temperatureFit(100)).toBe(1);
    // Entre los márgenes del 9 % caben 164 unidades.
    expect(temperatureFit(328)).toBe(0.5);
  });
});
