import type { PhotoFilterSettings, Size } from "../../model/types";
import { lerp } from "../brushes/pressure";
import { createRandom } from "../brushes/random";
import { FILTER_UNIT_WIDTH, MAX_BUBBLES } from "./shaderParams";

/*
 * Dónde está cada burbuja del filtro Burbujas. Se calcula aquí y no en el
 * shader: así cada píxel solo lee las posiciones, en lugar de repetir las
 * cuentas de las 25 burbujas, y se puede probar.
 *
 * Todo sale del número de la burbuja y del segundo: el lienzo, la pausa y
 * cada fotograma del video exportado la ponen en el mismo sitio. Las medidas
 * van en las unidades del shader (la imagen mide `FILTER_UNIT_WIDTH` de
 * ancho), con y hacia abajo.
 */

type BubbleSettings = PhotoFilterSettings["bubbles"];

/** Una burbuja en un instante, como la lee el shader. */
export interface PlacedBubble {
  x: number;
  y: number;
  radius: number;
  /** Su tono si es tornasol (de 0 a 1) o `CLEAR_HUE` si es transparente. */
  hue: number;
}

/** El radio con el tamaño ×1. La mayoría salen pequeñas (ver `traitsOf`). */
const SMALLEST_RADIUS = 14;
const LARGEST_RADIUS = 70;
/** Los segundos que tarda una burbuja en cruzar la imagen, al 100 %. */
const FASTEST_CROSSING = 7;
const SLOWEST_CROSSING = 13;
/** Cuánto se balancea de lado a lado como mucho, y cuántas veces por segundo. */
const SMALLEST_SWAY = 10;
const LARGEST_SWAY = 35;
const SLOWEST_SWAY = 0.6;
const FASTEST_SWAY = 1.4;
/** La parte de las burbujas que son tornasol; las demás, transparentes. */
const RAINBOW_SHARE = 0.55;
/** Con «Arriba y abajo», la parte de las burbujas que caen. */
const FALLING_SHARE = 0.5;

export const CLEAR_HUE = -1;

/**
 * Lo que distingue a cada burbuja, siempre igual para el mismo número: si
 * cambia la cantidad, las demás no se mueven ni cambian de tamaño.
 */
const traitsOf = (index: number) => {
  const random = createRandom(index * 7919 + 1);
  return {
    // Al cuadrado: abundan las pequeñas, como en las fotos de burbujas.
    radius: lerp(SMALLEST_RADIUS, LARGEST_RADIUS, random() ** 2),
    crossingSeconds: lerp(FASTEST_CROSSING, SLOWEST_CROSSING, random()),
    // Dónde empieza su recorrido: al principio no salen todas del borde.
    startProgress: random(),
    isFallingWhenAllowed: random() < FALLING_SHARE,
    hue: random() < RAINBOW_SHARE ? random() : CLEAR_HUE,
    swayAmplitude: lerp(SMALLEST_SWAY, LARGEST_SWAY, random()),
    swayFrequency: Math.PI * 2 * lerp(SLOWEST_SWAY, FASTEST_SWAY, random()),
    swayPhase: Math.PI * 2 * random(),
  };
};

/** Por dónde entra la burbuja en cada vuelta: cada vez por otro sitio. */
const entryOf = (index: number, lap: number) =>
  createRandom(index * 7919 + lap * 104729 + 2)();

/**
 * La burbuja número `index` a los `seconds` segundos, en una imagen que mide
 * `area` unidades. Al salir por un borde vuelve a entrar por el otro.
 */
export const placeBubble = (
  index: number,
  settings: BubbleSettings,
  seconds: number,
  area: Size
): PlacedBubble => {
  const traits = traitsOf(index);
  const radius = traits.radius * settings.size;
  // La velocidad acelera el reloj de la burbuja: al 200 %, a los 3 s está
  // donde al 100 % a los 6 s. El balanceo va con ese reloj, más o menos
  // rápido según su propia velocidad.
  const clock = seconds * settings.speed;
  const swayClock = clock * settings.swaySpeed;
  const progress = traits.startProgress + clock / traits.crossingSeconds;
  const lap = Math.floor(progress);
  const along = progress - lap;
  // Entra y sale entera: empieza y acaba a un radio fuera de la imagen.
  const above = -radius;
  const below = area.height + radius;
  const isFalling = settings.canFall && traits.isFallingWhenAllowed;
  const sway =
    Math.sin(swayClock * traits.swayFrequency + traits.swayPhase) *
    traits.swayAmplitude;
  return {
    x: entryOf(index, lap) * area.width + sway,
    y: isFalling ? lerp(above, below, along) : lerp(below, above, along),
    radius,
    hue: traits.hue,
  };
};

/**
 * Las burbujas a los `seconds` segundos en una imagen de `size`, para el
 * uniform `bubbles` del shader: x, y, radio y tono de cada una, seguidos.
 * Las que sobran hasta `MAX_BUBBLES` quedan a 0 (el shader no las lee).
 */
export const placeBubbles = (
  settings: BubbleSettings,
  seconds: number,
  size: Size
) => {
  const area = {
    width: FILTER_UNIT_WIDTH,
    height: (FILTER_UNIT_WIDTH * size.height) / size.width,
  };
  const placed = new Float32Array(MAX_BUBBLES * 4);
  for (let index = 0; index < settings.count; index++) {
    const { x, y, radius, hue } = placeBubble(index, settings, seconds, area);
    placed.set([x, y, radius, hue], index * 4);
  }
  return placed;
};
