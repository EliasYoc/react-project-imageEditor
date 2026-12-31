import { describe, expect, it } from "vitest";
import { gridPaths } from "./gridPaths";

/** Las x de las líneas verticales y las y de las horizontales, en orden. */
const positions = (path: string) => {
  const sorted = (pattern: RegExp) =>
    [...path.matchAll(pattern)]
      .map((match) => Number(match[1]))
      .sort((a, b) => a - b);
  return {
    vertical: sorted(/M([\d.-]+) [\d.-]+V/g),
    horizontal: sorted(/M[\d.-]+ ([\d.-]+)H/g),
  };
};

describe("gridPaths", () => {
  it("cuadros iguales desde el centro, sin líneas en los bordes", () => {
    const { center, lines } = gridPaths(
      { left: 0, top: 0, width: 400, height: 600 },
      4,
      1
    );
    expect(positions(center)).toEqual({
      vertical: [200.5],
      horizontal: [300.5],
    });
    expect(positions(lines)).toEqual({
      vertical: [100.5, 300.5],
      horizontal: [100.5, 200.5, 400.5, 500.5],
    });
  });

  it("en el lado largo, lo que sobra se reparte entre los dos bordes", () => {
    const { lines } = gridPaths(
      { left: 0, top: 0, width: 400, height: 500 },
      4,
      1
    );
    expect(positions(lines).horizontal).toEqual([50.5, 150.5, 350.5, 450.5]);
  });

  it("sigue a la vista, con cada línea en los píxeles de la pantalla", () => {
    const { center, lines } = gridPaths(
      { left: 10.3, top: -20.2, width: 101, height: 101 },
      4,
      2
    );
    for (const position of [
      ...Object.values(positions(center)).flat(),
      ...Object.values(positions(lines)).flat(),
    ]) {
      // Con dos píxeles físicos por px, el borde de la línea cae en uno.
      expect((position - 0.5) * 2).toBeCloseTo(
        Math.round((position - 0.5) * 2)
      );
    }
    expect(positions(center).vertical[0]).toBeCloseTo(10.3 + 50.5, 0);
    expect(positions(center).horizontal[0]).toBeCloseTo(-20.2 + 50.5, 0);
  });
});
