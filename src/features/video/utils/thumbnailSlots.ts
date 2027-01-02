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
    slots.push({
      start: index * step,
      end: Math.min(duration, (index + 1) * step),
    });
  }
  return slots;
};
