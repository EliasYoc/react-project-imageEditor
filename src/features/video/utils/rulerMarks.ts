import { secondsAt, xAt, type TimelineFrame } from "./timelineView";

/** Cada cuántos segundos puede ir un número. */
const STEPS = [0.5, 1, 2, 3, 5, 10, 15, 30, 60, 120, 300, 600];
/** Lo que se separan dos números, como poco, en px. */
const MIN_GAP = 54;

/** Cada cuántos segundos va un número a esa escala, sin amontonarse. */
export const rulerStep = (scale: number) =>
  STEPS.find((step) => step * scale >= MIN_GAP) ?? STEPS[STEPS.length - 1];

interface RulerMark {
  /** Los segundos desde el principio del trozo. */
  seconds: number;
  /** El centro del número. */
  x: number;
  /** El punto que lo separa del siguiente. */
  dotX: number;
}

/**
 * Los números que se ven encima de un trozo que empieza en `start` y dura
 * `length`. También el que asoma por cada lado de la pantalla.
 */
export const rulerMarks = (
  frame: TimelineFrame,
  start: number,
  length: number
): RulerMark[] => {
  const step = rulerStep(frame.scale);
  const first = Math.max(0, Math.floor((secondsAt(frame, 0) - start) / step));
  const last = Math.min(
    Math.floor(length / step),
    Math.ceil((secondsAt(frame, frame.width) - start) / step)
  );
  const marks: RulerMark[] = [];
  for (let index = first; index <= last; index++) {
    const seconds = index * step;
    const x = xAt(frame, start + seconds);
    marks.push({ seconds, x, dotX: x + (step * frame.scale) / 2 });
  }
  return marks;
};
