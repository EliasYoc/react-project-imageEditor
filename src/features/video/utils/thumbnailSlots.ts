import type { ThumbnailSlot } from "./readThumbnails";
import { secondsAt, type TimelineFrame } from "./timelineView";

/** Lo que mide una miniatura, en px: entre esto y el doble. */
export const MIN_THUMBNAIL_WIDTH = 38;

/**
 * Cuántos segundos hay de una miniatura a la siguiente. Siempre una potencia de
 * 2: con otra escala parecida, son las mismas, y no hay que leerlas otra vez.
 */
export const thumbnailStep = (scale: number) =>
  2 ** Math.ceil(Math.log2(MIN_THUMBNAIL_WIDTH / scale));

interface ThumbnailRange {
  /** El trozo del video. */
  start: number;
  end: number;
  /** Lo que dura el video entero. */
  duration: number;
}

/** El tramo de la miniatura número `index`, con ese paso. */
const slotAt = (
  index: number,
  step: number,
  duration: number
): ThumbnailSlot => ({
  start: index * step,
  end: Math.min(duration, (index + 1) * step),
});

/** Las de otras escalas, de la más parecida a la que menos. */
const SIMILAR_STEPS = [2, 0.5, 4, 0.25, 8];

/**
 * Las miniaturas de otras escalas que enseñan casi lo mismo que esa: al acercar
 * o alejar las barras, hacen de ella mientras se lee.
 */
export const similarThumbnails = (
  { start }: ThumbnailSlot,
  scale: number,
  duration: number
): ThumbnailSlot[] =>
  SIMILAR_STEPS.map((factor) => {
    const step = thumbnailStep(scale) * factor;
    return slotAt(Math.floor(start / step), step, duration);
  });

/**
 * Las miniaturas del trozo que se ven, y las de media pantalla más a cada lado,
 * para que estén listas al deslizar. Se reparten desde el segundo 0 del video,
 * no desde el trozo: al recortar no cambian.
 */
export const visibleThumbnails = (
  frame: TimelineFrame,
  { start, end, duration }: ThumbnailRange
): ThumbnailSlot[] => {
  const step = thumbnailStep(frame.scale);
  const from = Math.max(start, secondsAt(frame, -frame.width / 2));
  const to = Math.min(end, secondsAt(frame, frame.width * 1.5));
  const slots: ThumbnailSlot[] = [];
  for (let index = Math.floor(from / step); index * step < to; index++) {
    slots.push(slotAt(index, step, duration));
  }
  return slots;
};
