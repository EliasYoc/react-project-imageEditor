import type { LineRow } from "../../../lib/textLineBackground/lineBackgroundOutline";
import { LETTER_MIDDLE, type EntranceLayout } from "./entranceLayout";
import type { EntranceTiming } from "./entranceTiming";

/** Lo que tarda la caja en llegar al final de una pieza, como mucho. */
const GROWTH_SECONDS = 0.25;

/** Lo que tarda de más que la pieza, si esta llega muy rápido (una tecla). */
const EXTRA_SECONDS = 0.05;

/** Exacto al llegar: la figura del final es la misma que la del texto quieto. */
const mix = (from: number, to: number, progress: number) =>
  from * (1 - progress) + to * progress;

const smooth = (progress: number) => progress * progress * (3 - 2 * progress);

/** Cuánto ha crecido la caja (de 0 a 1) hacia la última pieza que salió. */
const growthAt = (
  { starts, pieceSeconds }: EntranceTiming,
  piece: number,
  seconds: number
) => {
  // Llega antes de que salga la siguiente: si no, el borde daría un salto.
  const untilNext = (starts[piece + 1] ?? Infinity) - starts[piece];
  const duration = Math.min(
    GROWTH_SECONDS,
    pieceSeconds + EXTRA_SECONDS,
    untilNext
  );
  return smooth(Math.min(1, (seconds - starts[piece]) / duration));
};

/** La pieza hacia la que crece la caja, dentro de su línea. */
interface GrowingPiece {
  index: number;
  isFirstInRow: boolean;
  isLastInRow: boolean;
  /** Cuánto ha crecido, de 0 a 1. */
  growth: number;
}

/** De lado a lado, lo que se ve de la línea de esa pieza. */
const grownSides = (
  { left, right }: LineRow,
  { runs, pieces }: EntranceLayout,
  padding: number,
  { index, isFirstInRow, isLastInRow, growth }: GrowingPiece
): Pick<LineRow, "left" | "right"> => {
  const isRightToLeft = runs.some(
    (run) => run.isRightToLeft && run.first <= index && index < run.end
  );
  const [start, end] = isRightToLeft ? [right, left] : [left, right];
  const edgeAfter = ({ x, width }: EntranceLayout["pieces"][number]) =>
    isRightToLeft
      ? Math.max(left, x - padding)
      : Math.min(right, x + width + padding);
  const edge = mix(
    isFirstInRow ? start : edgeAfter(pieces[index - 1]),
    isLastInRow ? end : edgeAfter(pieces[index]),
    growth
  );
  return isRightToLeft ? { left: edge, right } : { left, right: edge };
};

/**
 * El fondo de cada línea de un texto que entra, si la caja crece con él: se
 * abre desde donde se empieza a leer hasta la última pieza que salió y, al
 * empezar otra línea, baja hasta ella. Vacío si aún no salió ninguna.
 *
 * `rows` son los del texto entero, y `padding`, su margen interior.
 */
export const growRows = (
  rows: readonly LineRow[],
  layout: EntranceLayout,
  padding: number,
  seconds: number
): readonly LineRow[] => {
  const { pieces, timing, fontSize } = layout;
  const next = timing.starts.findIndex((start) => start >= seconds);
  const piece = (next === -1 ? pieces.length : next) - 1;
  if (piece < 0) return [];

  const growth = growthAt(timing, piece, seconds);
  const isLastPiece = piece === pieces.length - 1;
  const rowOf = (index: number) => {
    const middle = pieces[index].baseline - LETTER_MIDDLE * fontSize;
    return rows.findIndex(({ bottom }) => middle < bottom);
  };
  const row = rowOf(piece);
  /** Hasta qué línea se veía antes de esa pieza; -1, si no se veía nada. */
  const seenRow = piece > 0 ? rowOf(piece - 1) : -1;
  // Con la última pieza salen también las líneas vacías del final.
  const lastRow = isLastPiece ? rows.length - 1 : row;

  /** Dónde termina la caja si `index` es su última línea: lleva el margen. */
  const endBelow = (index: number) =>
    Math.min(rows[index].bottom + padding, rows[rows.length - 1].bottom);
  /** Lo que está debajo de lo que ya se veía sale de su borde de abajo. */
  const movedY = (y: number) =>
    seenRow === -1 ? y : mix(endBelow(seenRow), y, growth);

  const sides = grownSides(rows[row], layout, padding, {
    index: piece,
    isFirstInRow: seenRow !== row,
    isLastInRow: isLastPiece || rowOf(piece + 1) !== row,
    growth,
  });
  return rows.slice(0, lastRow + 1).map((whole, index) => {
    if (index < seenRow) return whole;
    return {
      ...whole,
      ...(index === row && sides),
      top: index === seenRow ? whole.top : movedY(whole.top),
      bottom: movedY(index === lastRow ? endBelow(index) : whole.bottom),
    };
  });
};
