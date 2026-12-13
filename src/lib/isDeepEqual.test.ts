import { describe, expect, it } from "vitest";
import { isDeepEqual } from "./isDeepEqual";

describe("isDeepEqual", () => {
  it("compara por contenido, sin importar el orden de las claves", () => {
    expect(
      isDeepEqual({ a: [1, { b: 2 }], c: "x" }, { c: "x", a: [1, { b: 2 }] })
    ).toBe(true);
    expect(isDeepEqual({ a: [1, 2] }, { a: [1, 3] })).toBe(false);
    expect(isDeepEqual({ a: [1, 2] }, { a: [1, 2, 3] })).toBe(false);
    expect(isDeepEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(isDeepEqual([1], { 0: 1 })).toBe(false);
  });

  it("una clave con undefined cuenta como si no estuviera", () => {
    expect(isDeepEqual({ a: 1, b: undefined }, { a: 1 })).toBe(true);
    expect(isDeepEqual({ a: null }, { a: undefined })).toBe(false);
  });
});
