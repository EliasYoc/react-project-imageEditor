import { describe, expect, it } from "vitest";
import {
  lineBackgroundRows,
  type LineRow,
} from "../../../lib/textLineBackground/lineBackgroundOutline";
import type { EntranceLayout } from "./entranceLayout";
import { growRows } from "./growingBox";

const LINE_HEIGHT = 12;
const PADDING = 3;
const PIECE_SECONDS = 0.35;
const NO_INK = { left: 0, right: 0, top: 0, bottom: 0 };

/** Dos líneas de dos palabras y una vacía al final, centradas. */
const ROWS = lineBackgroundRows(
  {
    lineWidths: [60, 100, 0],
    boxWidth: 106,
    boxHeight: 3 * LINE_HEIGHT + 2 * PADDING,
    padding: PADDING,
    lineHeight: LINE_HEIGHT,
    align: "center",
  },
  { cornerRadius: 3, minLineWidth: 5, minStep: 1.5 }
);

const layoutWith = (
  words: { x: number; width: number; line: number }[],
  isRightToLeft = false
): EntranceLayout => {
  const pieces = words.map(({ line, ...word }) => ({
    ...word,
    text: "hola",
    baseline: PADDING + (line + 0.8) * LINE_HEIGHT,
    ink: NO_INK,
  }));
  return {
    unit: "word",
    fontSize: 10,
    font: "",
    pieces,
    runs: [0, 1].map((line) => ({
      ...pieces[2 * line],
      first: 2 * line,
      end: 2 * line + 2,
      isRightToLeft,
    })),
    timing: {
      starts: [0, 0.15, 0.3, 0.45],
      pieceSeconds: PIECE_SECONDS,
      arrivedAt: 0.8,
      endsAt: 0.8,
    },
  };
};

const LAYOUT = layoutWith([
  { x: 23, width: 25, line: 0 },
  { x: 53, width: 30, line: 0 },
  { x: 3, width: 40, line: 1 },
  { x: 48, width: 55, line: 1 },
]);

const rowsAt = (seconds: number, layout = LAYOUT) =>
  growRows(ROWS, layout, PADDING, seconds);

const endOf = (rows: readonly LineRow[]) => rows.at(-1)?.bottom ?? 0;

describe("growRows", () => {
  it("al empezar no hay caja; crece con cada palabra, con su margen, y termina como la del texto quieto", () => {
    expect(rowsAt(0)).toEqual([]);

    // La primera palabra ya llegó y la segunda va a salir.
    const [first, ...others] = rowsAt(0.15);
    expect(others).toEqual([]);
    expect(first.left).toBe(ROWS[0].left);
    expect(first.right).toBeCloseTo(23 + 25 + PADDING);
    expect(first.bottom).toBeCloseTo(ROWS[0].bottom + PADDING);

    // La primera línea, entera; la segunda, hasta su primera palabra.
    const twoLines = rowsAt(0.45);
    expect(twoLines).toHaveLength(2);
    expect(twoLines[0]).toEqual(ROWS[0]);
    expect(twoLines[1].right).toBeCloseTo(3 + 40 + PADDING);

    // Al final, también la línea vacía.
    expect(rowsAt(0.8)).toEqual(ROWS);
    expect(rowsAt(Infinity)).toEqual(ROWS);
  });

  it("no da saltos: las líneas siguen pegadas y el borde de abajo solo baja, poco a poco", () => {
    let previousEnd = endOf(rowsAt(0.001));
    for (let seconds = 0.001; seconds < 0.8; seconds += 0.001) {
      const rows = rowsAt(seconds);
      for (let index = 1; index < rows.length; index++) {
        expect(rows[index].top).toBe(rows[index - 1].bottom);
      }
      const step = endOf(rows) - previousEnd;
      expect(step).toBeGreaterThanOrEqual(-1e-9);
      expect(step).toBeLessThan(0.05 * LINE_HEIGHT);
      previousEnd = endOf(rows);
    }
  });

  it("lo que se lee de derecha a izquierda la abre desde la derecha", () => {
    const arabic = layoutWith(
      [
        { x: 58, width: 25, line: 0 },
        { x: 23, width: 30, line: 0 },
        { x: 63, width: 40, line: 1 },
        { x: 3, width: 55, line: 1 },
      ],
      true
    );
    const [row] = rowsAt(0.15, arabic);
    expect(row.right).toBe(ROWS[0].right);
    expect(row.left).toBeCloseTo(58 - PADDING);
    expect(rowsAt(0.8, arabic)).toEqual(ROWS);
  });
});
