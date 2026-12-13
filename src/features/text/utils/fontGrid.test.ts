import { describe, expect, it } from "vitest";
import { fontIndexAfterArrow } from "./fontGrid";

// Cinco fuentes en dos filas, por columnas:
//   0 2 4
//   1 3
describe("fontIndexAfterArrow", () => {
  it("a los lados salta de columna y arriba o abajo cambia de fila", () => {
    expect(fontIndexAfterArrow(0, "ArrowRight", 5)).toBe(2);
    expect(fontIndexAfterArrow(3, "ArrowLeft", 5)).toBe(1);
    expect(fontIndexAfterArrow(2, "ArrowDown", 5)).toBe(3);
    expect(fontIndexAfterArrow(3, "ArrowUp", 5)).toBe(2);
  });

  it("en un borde se queda donde está", () => {
    expect(fontIndexAfterArrow(0, "ArrowLeft", 5)).toBe(0);
    expect(fontIndexAfterArrow(0, "ArrowUp", 5)).toBe(0);
    expect(fontIndexAfterArrow(1, "ArrowDown", 5)).toBe(1);
    expect(fontIndexAfterArrow(4, "ArrowRight", 5)).toBe(4);
    // La última columna está a medias: debajo de la 4 no hay nada.
    expect(fontIndexAfterArrow(4, "ArrowDown", 5)).toBe(4);
    expect(fontIndexAfterArrow(3, "ArrowRight", 5)).toBe(3);
  });

  it("otras teclas no son suyas", () => {
    expect(fontIndexAfterArrow(0, "Home", 5)).toBeNull();
    expect(fontIndexAfterArrow(0, "Enter", 5)).toBeNull();
  });
});
