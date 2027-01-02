import { createStore } from "zustand/vanilla";
import type { VideoSource } from "../../../editor/model/types";
import { clamp } from "../../../lib/clamp";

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
/** Lo más cerca que se puede ver. */
const MAX_SCALE = 160;
/** Un video entero ocupa esta parte del ancho: es lo más lejos que se ve. */
const WHOLE_VIDEO_WIDTH_RATIO = 0.6;

/** La escala más pequeña, con el video entero a la vista, y la más grande. */
export const scaleLimits = (duration: number, width: number) => {
  const min = (WHOLE_VIDEO_WIDTH_RATIO * width) / duration;
  // Uno muy corto ya se ve entero a más escala que la más grande.
  return { min, max: Math.max(MAX_SCALE, 2 * min) };
};

/** La escala al abrir un video: uno corto se ve entero, más de cerca. */
export const initialScale = (duration: number, width: number) =>
  Math.max(NORMAL_SCALE, scaleLimits(duration, width).min);

/**
 * La escala que se eligió para cada video al ampliar. Dura lo que el video esté
 * abierto: sigue al ir a otra sección y volver.
 */
const chosenScales = new WeakMap<HTMLVideoElement, number>();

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
 * La vista de la línea de tiempo de un video: un store fuera de React, porque cambia en
 * cada fotograma. Las barras y los canvas se pintan con `onPaint`, todos a la vez
 * y como mucho una vez por frame de la pantalla.
 */
export const createTimelineView = ({ element, duration }: VideoSource) => {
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
    /** Se ajusta al ancho de la pantalla. */
    setWidth: (width: number) => {
      const { min, max } = scaleLimits(duration, width);
      const scale = chosenScales.get(element) ?? initialScale(duration, width);
      store.setState({ width, scale: clamp(scale, min, max) });
    },
    /** Acerca o aleja las barras, con la línea en el mismo segundo. */
    zoomTo: (wanted: number) => {
      const { min, max } = scaleLimits(duration, store.getState().width);
      const scale = clamp(wanted, min, max);
      chosenScales.set(element, scale);
      store.setState({ scale });
    },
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
