export type PaperSide = "top" | "right" | "bottom" | "left";

/** Cada cuánto se rompe el borde, en % del lado. */
const STEP = 5;

/**
 * La forma (`clip-path`) de un papel rasgado por los lados que se digan. Con
 * la misma semilla sale siempre igual: el papel no cambia al volver a abrir.
 */
export const tornEdge = (seed: number, sides: readonly PaperSide[]) => {
  let state = seed;
  const random = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  /** Cuánto entra el rasgón, en %: nada en un lado cortado con tijeras. */
  const bite = (side: PaperSide, depth: number) =>
    sides.includes(side) ? Number((random() * depth).toFixed(1)) : 0;

  const points: string[] = [];
  for (let x = 0; x <= 100; x += STEP) {
    points.push(`${x}% ${bite("top", 5)}%`);
  }
  for (let y = STEP; y <= 100; y += STEP) {
    points.push(`${100 - bite("right", 3)}% ${y}%`);
  }
  for (let x = 100; x >= 0; x -= STEP) {
    points.push(`${x}% ${100 - bite("bottom", 6)}%`);
  }
  for (let y = 100 - STEP; y > 0; y -= STEP) {
    points.push(`${bite("left", 3)}% ${y}%`);
  }
  return `polygon(${points.join(", ")})`;
};
