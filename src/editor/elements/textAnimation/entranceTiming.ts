import { createRandom } from "../../engine/brushes/random";
import type {
  TextAnimation,
  TextAnimationSpeed,
  TextAnimationUnit,
} from "../../model/types";
import { TEXT_ANIMATION_TRAITS } from "./textAnimationTraits";

/*
 * Cuándo entra cada pieza (letra, palabra o línea) de un texto con animación.
 */

/**
 * Las piezas que se mueven a la vez, como mucho: cada una se pinta aparte en
 * cada fotograma, y con más un móvil no llega a tiempo.
 */
export const MAX_MOVING_PIECES = 80;

const SPEEDS: Record<TextAnimationSpeed, number> = {
  slow: 0.6,
  normal: 1,
  fast: 1.6,
};

/** Cada cuánto sale una pieza si el texto entra por algo que no es lo de su animación. */
const UNIT_GAPS: Record<TextAnimationUnit, number> = {
  letter: 0.035,
  word: 0.15,
  line: 0.3,
};

export interface EntranceTiming {
  /** En qué segundo empieza a entrar cada pieza, en el orden en que se leen. */
  starts: readonly number[];
  /** Lo que tarda cada una en llegar a su sitio. */
  pieceSeconds: number;
  /** Cuándo han llegado todas. */
  arrivedAt: number;
  /** Cuándo queda todo quieto: algunas animaciones siguen un poco (el cursor). */
  endsAt: number;
}

/**
 * Por dónde entra un texto de `letterCount` letras: lo que eligió el usuario o
 * lo de su animación. En un texto largo se moverían demasiadas letras a la vez
 * (`MAX_MOVING_PIECES`): entonces entra por palabras, que se ve parecido.
 */
export const entranceUnit = (
  { id, speed, unit, maxSeconds }: TextAnimation,
  letterCount: number
): TextAnimationUnit => {
  const traits = TEXT_ANIMATION_TRAITS[id];
  if (unit) return unit;
  if (traits.unit !== "letter") return traits.unit;
  const pieceSeconds = traits.pieceSeconds / SPEEDS[speed];
  const gap = Math.min(
    traits.gapSeconds / SPEEDS[speed],
    ((maxSeconds ?? Infinity) - pieceSeconds) / Math.max(1, letterCount)
  );
  return pieceSeconds / gap > MAX_MOVING_PIECES ? "word" : "letter";
};

/** Nadie teclea como un reloj, y tras un signo de puntuación se para un poco. */
const typingGap = (letter: string, index: number, gap: number) =>
  gap * (0.6 + 0.8 * createRandom(index)()) +
  (/[.,;:!?…]$/.test(letter) ? 0.14 : 0);

/**
 * Cuándo entra cada pieza. Las de un texto largo salen más seguidas, para que
 * la entrada no pase de `maxSeconds`; y si aun así se moverían más de
 * `MAX_MOVING_PIECES` a la vez, cada una tarda menos en llegar.
 */
export const entranceTiming = (
  pieces: readonly string[],
  unit: TextAnimationUnit,
  { id, speed, maxSeconds }: TextAnimation
): EntranceTiming => {
  const traits = TEXT_ANIMATION_TRAITS[id];
  const isOwnUnit = unit === traits.unit;
  const gap = isOwnUnit ? traits.gapSeconds : UNIT_GAPS[unit];
  let elapsed = 0;
  const naturalStarts = pieces.map((piece, index) => {
    const start = elapsed;
    elapsed += traits.isTyped && isOwnUnit ? typingGap(piece, index, gap) : gap;
    return start;
  });
  const lastStart = naturalStarts.at(-1) ?? 0;

  const limit = maxSeconds ?? Infinity;
  const naturalSpan = lastStart / SPEEDS[speed];
  let pieceSeconds = traits.pieceSeconds / SPEEDS[speed];
  /** Lo que pasa desde que sale la primera hasta que sale la última. */
  let span = Math.max(0, Math.min(naturalSpan, limit - pieceSeconds));
  /** Las tandas de piezas que se pueden mover a la vez que hay en el texto. */
  const batches = (pieces.length - 1) / MAX_MOVING_PIECES;
  if (pieceSeconds * batches > span) {
    span = Math.min(naturalSpan, limit / (1 + 1 / batches));
    pieceSeconds = Math.min(pieceSeconds, span / batches);
  }

  const arrivedAt = span + pieceSeconds;
  return {
    starts: naturalStarts.map((start) =>
      lastStart > 0 ? (start * span) / lastStart : 0
    ),
    pieceSeconds,
    arrivedAt,
    endsAt: arrivedAt + (traits.tailSeconds ?? 0),
  };
};

/** Por dónde va la entrada en un momento. */
export interface EntranceFrame {
  /** Cuántas piezas están ya en su sitio: son las primeras. */
  arrivedCount: number;
  /** Por dónde va (de 0 a 1) cada una de las siguientes, que están de camino. */
  progress: number[];
}

export const entranceFrameAt = (
  { starts, pieceSeconds }: EntranceTiming,
  seconds: number
): EntranceFrame => {
  let arrivedCount = 0;
  while (
    arrivedCount < starts.length &&
    seconds >= starts[arrivedCount] + pieceSeconds
  ) {
    arrivedCount++;
  }
  const progress: number[] = [];
  for (
    let index = arrivedCount;
    index < starts.length && seconds > starts[index];
    index++
  ) {
    progress.push((seconds - starts[index]) / pieceSeconds);
  }
  return { arrivedCount, progress };
};
