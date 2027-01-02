/*
 * Lanzar algo que se arrastra: al soltarlo sigue deslizándose y frena poco a
 * poco, como en Instagram. Recorre `velocidad × FLING_MS` y tarda unas 5 veces
 * eso.
 */

const FLING_MS = 325;
/** Más despacio que esto (px/ms) al soltar, no se desliza. */
const MIN_FLING_SPEED = 0.1;
/** Los movimientos del dedo con los que se calcula la velocidad al soltar. */
const VELOCITY_WINDOW_MS = 80;

export interface FingerMove {
  /** El `timeStamp` de su evento. */
  time: number;
  x: number;
}

/** Los últimos movimientos del dedo, con el nuevo. */
export const addFingerMove = (
  moves: readonly FingerMove[],
  move: FingerMove
): FingerMove[] => [
  ...moves.filter(({ time }) => move.time - time < VELOCITY_WINDOW_MS),
  move,
];

/** Cuántos píxeles se desliza al soltarlo (0 si el dedo ya se había parado). */
export const flingDistance = (
  moves: readonly FingerMove[],
  releasedAt: number
) => {
  const [first] = moves;
  const last = moves[moves.length - 1];
  const time = last.time - first.time;
  if (releasedAt - last.time > VELOCITY_WINDOW_MS || time <= 0) return 0;
  const speed = (last.x - first.x) / time;
  return Math.abs(speed) > MIN_FLING_SPEED ? speed * FLING_MS : 0;
};

/** Qué parte del camino lleva a los `elapsed` ms de soltarlo (1 al llegar). */
export const flingProgress = (elapsed: number) => {
  const progress = 1 - Math.exp(-elapsed / FLING_MS);
  return progress > 0.995 ? 1 : progress;
};
