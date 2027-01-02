import { createStore } from "zustand/vanilla";

/** Lo que se ve de la línea de tiempo en un momento. */
export interface TimelineFrame {
  /** El segundo del video que hay debajo de la línea, en el centro. */
  now: number;
  /** Píxeles por segundo. */
  scale: number;
  /** Lo que mide de lado a lado, en píxeles. */
  width: number;
  /**
   * Falso mientras se recorta: el video enseña el borde que se mueve, no lo que
   * hay debajo de la línea.
   */
  followsVideo: boolean;
}

/** Los píxeles por segundo con los que se abre un video. */
const NORMAL_SCALE = 20;
/** Uno corto se abre más de cerca: ocupa al menos esta parte del ancho. */
const MIN_VIDEO_WIDTH_RATIO = 0.6;

export const initialScale = (duration: number, width: number) =>
  Math.max(NORMAL_SCALE, (MIN_VIDEO_WIDTH_RATIO * width) / duration);

/** En qué píxel, desde la izquierda, cae un segundo del video. */
export const xAt = (
  { now, scale, width }: Omit<TimelineFrame, "followsVideo">,
  seconds: number
): number => width / 2 + (seconds - now) * scale;

/** Qué segundo del video cae en ese píxel. */
export const secondsAt = (
  { now, scale, width }: Omit<TimelineFrame, "followsVideo">,
  x: number
): number => now + (x - width / 2) / scale;

type Painter = (frame: TimelineFrame) => void;

/**
 * La vista de la línea de tiempo: un store fuera de React, porque cambia en
 * cada fotograma. Las barras y los canvas se pintan con `onPaint`, todos a la vez
 * y como mucho una vez por frame de la pantalla.
 */
export const createTimelineView = () => {
  const store = createStore<TimelineFrame>()(() => ({
    now: 0,
    scale: NORMAL_SCALE,
    width: 0,
    followsVideo: true,
  }));
  const painters = new Set<Painter>();
  let scheduled: number | null = null;

  const paint = () => {
    scheduled = null;
    const frame = store.getState();
    if (frame.width === 0) return;
    for (const painter of painters) painter(frame);
  };
  const repaint = () => {
    scheduled ??= requestAnimationFrame(paint);
  };
  store.subscribe(repaint);

  return {
    ...store,
    /** Lo pinta todo en el próximo frame. */
    repaint,
    /** Si algo ha cambiado, lo pinta ya, sin esperar al próximo frame. */
    flush: () => {
      if (scheduled === null) return;
      cancelAnimationFrame(scheduled);
      paint();
    },
    /** Pinta ya y con cada cambio. Devuelve cómo dejar de hacerlo. */
    onPaint: (painter: Painter) => {
      painters.add(painter);
      const frame = store.getState();
      if (frame.width > 0) painter(frame);
      return () => {
        painters.delete(painter);
      };
    },
  };
};

export type TimelineView = ReturnType<typeof createTimelineView>;
