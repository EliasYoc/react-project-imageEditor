import { describe, expect, it } from "vitest";
import { gainEnvelope } from "./gainEnvelope";

describe("gainEnvelope", () => {
  it("sin fundidos, el volumen se queda igual todo el trozo", () => {
    expect(
      gainEnvelope({ length: 15, volume: 0.5, fadeIn: 0, fadeOut: 0 })
    ).toEqual([{ time: 0, value: 0.5 }]);
  });

  it("sube al empezar y baja a 0 en el último segundo", () => {
    expect(
      gainEnvelope({ length: 15, volume: 0.8, fadeIn: 0.01, fadeOut: 1 })
    ).toEqual([
      { time: 0, value: 0 },
      { time: 0.01, value: 0.8 },
      { time: 14, value: 0.8 },
      { time: 15, value: 0 },
    ]);
  });
});
