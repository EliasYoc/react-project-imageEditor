import { describe, expect, it } from "vitest";
import { FONT_NAME_SIZE, fitFontName } from "./fitFontName";

/** Una fuente en la que cada letra mide 10 px al tamaño normal. */
const fit = (name: string) => fitFontName(name, 80, (text) => text.length * 10);
const whole = (fontSize: number) => ({ fontSize, isCut: false });

describe("fitFontName", () => {
  it("un nombre que cabe se queda con el tamaño normal", () => {
    expect(fit("Pacifico")).toEqual(whole(FONT_NAME_SIZE));
  });

  it("si por poco no cabe, encoge sin partirse", () => {
    expect(fit("Shantell!")).toEqual(whole(12));
  });

  it("si no, en una línea o en dos: lo que quede más grande", () => {
    // Una palabra: no se puede partir.
    expect(fit("Comfortaaa")).toEqual(whole(11));
    // En una línea quedaría a 7; en dos, «Permanent» manda.
    expect(fit("Permanent Marker")).toEqual(whole(12));
    // En dos líneas cabría a más, pero no en el alto del botón.
    expect(fit("Henny Penny")).toEqual(whole(13));
  });

  it("uno de tres o cuatro líneas se corta, sin bajar de 10 px", () => {
    expect(fit("Libre Barcode Extended Text")).toEqual({
      fontSize: 10,
      isCut: true,
    });
  });
});
