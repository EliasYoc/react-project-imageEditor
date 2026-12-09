import { describe, expect, it } from "vitest";
import { maxVideoMinutes } from "./maxVideoMinutes";

describe("cuántos minutos puede durar un video", () => {
  it("20 en un ordenador y 10 en un móvil, si se puede escribir en el disco", () => {
    expect(maxVideoMinutes({ canWriteToDisk: true, isTouch: false })).toBe(20);
    expect(maxVideoMinutes({ canWriteToDisk: true, isTouch: true })).toBe(10);
  });

  it("2 si no se puede (el video exportado se arma en memoria), sea cual sea el equipo", () => {
    expect(maxVideoMinutes({ canWriteToDisk: false, isTouch: false })).toBe(2);
    expect(maxVideoMinutes({ canWriteToDisk: false, isTouch: true })).toBe(2);
  });
});
