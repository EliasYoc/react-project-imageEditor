import { describe, expect, it } from "vitest";
import { countLetters, sliceLine } from "./textSlices";

const texts = (...args: Parameters<typeof sliceLine>) =>
  sliceLine(...args).map(({ text }) => text);

describe("las piezas de una línea", () => {
  it("se parte en palabras o letras, y cada una sabe dónde empieza", () => {
    expect(sliceLine(" Hola  tú", "word")).toEqual([
      { text: "Hola", start: 1 },
      { text: "tú", start: 7 },
    ]);
    expect(sliceLine("a tú", "letter")).toEqual([
      { text: "a", start: 0 },
      { text: "t", start: 2 },
      { text: "ú", start: 3 },
    ]);
    expect(texts("Hola tú", "line")).toEqual(["Hola tú"]);
    expect(texts("   ", "line")).toEqual([]);
  });

  it("no parte los emojis hechos de varios", () => {
    expect(texts("¡👨‍👩‍👧🇲🇽!", "letter")).toEqual(["¡", "👨‍👩‍👧", "🇲🇽", "!"]);
    expect(countLetters("👨‍👩‍👧 🇲🇽 a")).toBe(3);
  });

  it("lo que va de derecha a izquierda entra por palabras; mezclado, la línea entera", () => {
    expect(texts("مرحبا بالعالم", "letter")).toEqual(["مرحبا", "بالعالم"]);
    expect(texts("مرحبا بالعالم", "line")).toEqual(["مرحبا بالعالم"]);
    expect(texts("مرحبا hola", "word")).toEqual(["مرحبا hola"]);
  });
});
