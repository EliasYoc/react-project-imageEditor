import { createRandom } from "./random";

/** Cómo gira la punta poco a poco a lo largo del trazo. */
export interface AngleDrift {
  /**
   * Cuánto gira, como mucho, a cada lado de un giro al azar de cada trazo:
   * ± esta proporción de media vuelta (como `jitter.angle`).
   */
  amount: number;
  /** Cada cuánto cambia de rumbo, en tamaños del pincel. */
  length: number;
}

/** Para que el giro de cada trazo no salga del mismo número que el primer tramo. */
const CENTER_SALT = 0x5bd1e995;

/** Para que cada tramo salga de un número distinto de la semilla. */
const KNOT_STEP = 0x9e3779b1;

/** Un número de −1 a 1 por cada tramo del ruido, sacado de la semilla. */
const knotValue = (seed: number, index: number) =>
  createRandom((seed ^ Math.imul(index + 1, KNOT_STEP)) >>> 0)() * 2 - 1;

/**
 * El giro de la punta (en radianes) a `distance` del principio del trazo:
 * se va girando poco a poco, sin saltos, a un lado y a otro de un giro al
 * azar de cada trazo (así cada toque sale girado de otra forma).
 *
 * Es un ruido de una dimensión: un valor al azar cada `length` tamaños del
 * pincel, mezclado suave entre uno y el siguiente. Cada valor sale de la
 * semilla del trazo y de su número, no del orden de los sellos: el trazo en
 * vivo, por partes, sale igual que pintado de una vez.
 *
 * A diferencia del giro al azar de cada sello, este es el mismo en muchos
 * sellos seguidos: no se compensa entre ellos, y el ancho del trazo cambia
 * con la forma de la punta.
 */
export const driftAngle = (
  { amount, length }: AngleDrift,
  seed: number,
  distance: number,
  brushSize: number
) => {
  const center = createRandom((seed ^ CENTER_SALT) >>> 0)() * Math.PI * 2;
  const position = distance / (length * brushSize);
  const index = Math.floor(position);
  const t = position - index;
  const blend = t * t * (3 - 2 * t);
  const from = knotValue(seed, index);
  const to = knotValue(seed, index + 1);
  return center + amount * Math.PI * (from + (to - from) * blend);
};
