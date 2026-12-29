import type { TextFilterId } from "../../model/types";

/**
 * Cada cuántos segundos se repite un filtro, sin salto. Es lo que dura el
 * video más corto de un lienzo o una foto (`ANIMATION_VIDEO_SECONDS`): los de
 * 15, 30 y 60 s se pueden ver en bucle. Los shaders cuentan con ello: todo lo
 * que se mueve da un número entero de vueltas en este tiempo.
 */
export const TEXT_FILTER_LOOP_SECONDS = 15;

interface TextFilterTraits {
  /**
   * Cuántas veces por segundo cambia. Cada cambio repinta la capa entera de
   * los elementos: no pasan de 30, y los que van a saltos, a su ritmo.
   */
  framesPerSecond: number;
  /**
   * El segundo que sale en una imagen exportada y en la vista previa, donde
   * no se mueve: uno en que el filtro se reconoce y el texto se lee entero.
   */
  stillSeconds: number;
  /** Cuánto se sale de las letras (su luz, las chispas), en tamaños de letra. */
  reach: number;
}

export const TEXT_FILTER_TRAITS: Record<TextFilterId, TextFilterTraits> = {
  glitter: { framesPerSecond: 30, stillSeconds: 2.2, reach: 0.25 },
  // A los 2 s empieza a deshacerse, por la izquierda.
  dissolve: { framesPerSecond: 30, stillSeconds: 2.4, reach: 0.8 },
  sparkles: { framesPerSecond: 30, stillSeconds: 2.2, reach: 0.8 },
  neon: { framesPerSecond: 30, stillSeconds: 1, reach: 0.6 },
  shine: { framesPerSecond: 30, stillSeconds: 1.2, reach: 0.6 },
  pixel: { framesPerSecond: 4, stillSeconds: 0, reach: 0.25 },
  // Los primeros 0,4 s son los de los cortes.
  glitch: { framesPerSecond: 12, stillSeconds: 0.25, reach: 0.45 },
  rainbow: { framesPerSecond: 30, stillSeconds: 2.2, reach: 0.6 },
  fire: { framesPerSecond: 30, stillSeconds: 2.2, reach: 0.8 },
  metal: { framesPerSecond: 30, stillSeconds: 1.2, reach: 0.15 },
  waves: { framesPerSecond: 30, stillSeconds: 1, reach: 0.15 },
  scribble: { framesPerSecond: 6, stillSeconds: 0, reach: 0.1 },
};

/** Para que un tiempo justo en el borde de un fotograma no caiga en el anterior. */
const ROUNDING_EPSILON = 1e-4;

/**
 * El fotograma del filtro que toca en `seconds`, dentro de su vuelta: mientras
 * no cambie, el filtro se ve igual y no hay que repintarlo.
 */
export const textFilterFrame = (filter: TextFilterId, seconds: number) => {
  const { framesPerSecond } = TEXT_FILTER_TRAITS[filter];
  const framesInLoop = TEXT_FILTER_LOOP_SECONDS * framesPerSecond;
  const frame = Math.floor(seconds * framesPerSecond + ROUNDING_EPSILON);
  return ((frame % framesInLoop) + framesInLoop) % framesInLoop;
};

/** El segundo de la vuelta en que empieza un fotograma: el que recibe el shader. */
export const textFilterFrameSeconds = (filter: TextFilterId, frame: number) =>
  frame / TEXT_FILTER_TRAITS[filter].framesPerSecond;
