import {
  equalizeSmallSteps,
  lineBackgroundOutline,
  type LineBackgroundStyle,
  type TextLinesLayout,
} from "./lineBackgroundOutline";

/**
 * Líneas de 30 px de alto con un margen de 10 px: la caja mide de ancho la
 * línea más ancha más 20, y de alto 30 por línea más 20.
 */
const layout = (
  lineWidths: number[],
  overrides: Partial<TextLinesLayout> = {}
): TextLinesLayout => ({
  lineWidths,
  boxWidth: Math.max(...lineWidths) + 20,
  boxHeight: lineWidths.length * 30 + 20,
  padding: 10,
  lineHeight: 30,
  align: "center",
  ...overrides,
});

const style = (
  overrides: Partial<LineBackgroundStyle> = {}
): LineBackgroundStyle => ({
  cornerRadius: 8,
  minLineWidth: 0,
  minStep: 8,
  ...overrides,
});

/** Solo dónde están las esquinas, sin su radio. */
const pointsOf = (corners: { x: number; y: number }[]) =>
  corners.map(({ x, y }) => [x, y]);

describe("lineBackgroundOutline", () => {
  it("una línea es una caja redondeada", () => {
    expect(lineBackgroundOutline(layout([100]), style())).toEqual([
      { x: 120, y: 0, radius: 8 },
      { x: 120, y: 50, radius: 8 },
      { x: 0, y: 50, radius: 8 },
      { x: 0, y: 0, radius: 8 },
    ]);
  });

  it("centradas, cada línea tiene su ancho y los escalones salen a los dos lados", () => {
    // Arriba, 200 + 20 de margen; abajo, 100 + 20, centrada (de 50 a 170).
    // Las esquinas en (170, 40) y (50, 40) son las curvas hacia dentro.
    const corners = lineBackgroundOutline(layout([200, 100]), style());
    expect(pointsOf(corners)).toEqual([
      [220, 0],
      [220, 40],
      [170, 40],
      [170, 80],
      [50, 80],
      [50, 40],
      [0, 40],
      [0, 0],
    ]);
    expect(corners.every(({ radius }) => radius === 8)).toBe(true);
  });

  it("a la izquierda, el lado izquierdo es recto", () => {
    const corners = lineBackgroundOutline(
      layout([200, 100], { align: "left" }),
      style()
    );
    expect(pointsOf(corners)).toEqual([
      [220, 0],
      [220, 40],
      [120, 40],
      [120, 80],
      [0, 80],
      [0, 0],
    ]);
  });

  it("a la derecha, el lado derecho es recto", () => {
    const corners = lineBackgroundOutline(
      layout([200, 100], { align: "right" }),
      style()
    );
    expect(pointsOf(corners)).toEqual([
      [220, 0],
      [220, 80],
      [100, 80],
      [100, 40],
      [0, 40],
      [0, 0],
    ]);
  });

  it("un escalón corto lleva curvas más pequeñas: no se pisan", () => {
    // Escalón de 15 px a cada lado: sus dos curvas miden 7,5 como mucho.
    // Las de fuera, la mitad del alto de su línea (40 / 2).
    const corners = lineBackgroundOutline(
      layout([130, 100]),
      style({ cornerRadius: 30 })
    );
    expect(corners.map(({ radius }) => radius)).toEqual([
      20, 7.5, 7.5, 20, 20, 7.5, 7.5, 20,
    ]);
  });

  it("una línea vacía conserva un ancho mínimo y la figura no se corta", () => {
    // La de en medio: 20 de mínimo + 20 de margen, centrada (de 40 a 80).
    const corners = lineBackgroundOutline(
      layout([100, 0, 100]),
      style({ minLineWidth: 20 })
    );
    expect(pointsOf(corners)).toEqual([
      [120, 0],
      [120, 40],
      [80, 40],
      [80, 70],
      [120, 70],
      [120, 110],
      [0, 110],
      [0, 70],
      [40, 70],
      [40, 40],
      [0, 40],
      [0, 0],
    ]);
  });

  it("ninguna línea pasa del ancho de la caja, aunque sea más corta que el mínimo", () => {
    const corners = lineBackgroundOutline(
      layout([5]),
      style({ minLineWidth: 20 })
    );
    expect(Math.max(...corners.map(({ x }) => x))).toBe(25);
  });

  it("sin ancho no hay nada que pintar", () => {
    expect(
      lineBackgroundOutline(layout([0], { padding: 0, boxWidth: 0 }), style())
    ).toEqual([]);
  });
});

describe("equalizeSmallSteps", () => {
  it("dos líneas que casi miden lo mismo toman el ancho de la más ancha", () => {
    // Centradas, 5 px de diferencia son 2,5 a cada lado: menos que 8.
    expect(equalizeSmallSteps([220, 215, 120], "center", 8)).toEqual([
      220, 220, 120,
    ]);
  });

  it("un escalón igual o mayor que el mínimo se queda", () => {
    expect(equalizeSmallSteps([220, 204], "center", 8)).toEqual([220, 204]);
    expect(equalizeSmallSteps([220, 212], "left", 8)).toEqual([220, 212]);
  });

  it("al ensanchar una línea, si queda otro escalón pequeño, también se iguala", () => {
    expect(equalizeSmallSteps([100, 106, 112], "left", 8)).toEqual([
      112, 112, 112,
    ]);
  });
});
