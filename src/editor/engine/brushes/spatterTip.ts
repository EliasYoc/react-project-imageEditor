import type { Point, Rgba } from "../../model/types";
import { createRandom } from "./random";

/**
 * Salpicaduras distintas. Cada sello del Spray usa una, con un giro al azar:
 * con tres no se nota que se repiten.
 */
export const SPATTER_VARIANTS = 3;

/** Gotas de una salpicadura por cada píxel de tamaño del pincel. */
const DROPS_PER_PIXEL = 2.6;

/**
 * Radio de las gotas, en proporción a la raíz del tamaño del pincel: uno 4
 * veces más grande deja gotas el doble de grandes, y 4 veces más. Si
 * crecieran con el pincel, uno grande dejaría confeti.
 */
const DROP_RADIUS = { min: 0.055, max: 0.32 };

/** Radio mínimo de una gota, en píxeles del documento: menos no se vería. */
const MIN_DROP_RADIUS = 0.35;

/** Cuánto escasean las gotas grandes: con 1 habría de todos los tamaños por igual. */
const SMALL_DROPS_BIAS = 12;

/**
 * Cuánto se abre la salpicadura desde el centro (la desviación de un reparto
 * normal), en radios del pincel.
 */
const SPREAD = 0.4;

/** Una gota: su centro (desde el de la salpicadura) y su radio, en píxeles del documento. */
export interface Drop extends Point {
  radius: number;
}

/**
 * Las gotas que deja un pincel de `size` píxeles, como la pintura de un
 * aerosol: una niebla de gotas diminutas, más densa en el centro, y alguna
 * gota grande. Ninguna sale del círculo del pincel, y la misma `variant` da
 * siempre las mismas.
 */
export const spatterDrops = (size: number, variant: number): Drop[] => {
  const random = createRandom(variant + 1);
  const { min, max } = DROP_RADIUS;
  // Parte del reparto normal que cae dentro del círculo: solo se usa esa.
  const inside = 1 - Math.exp(-1 / (2 * SPREAD ** 2));
  return Array.from({ length: Math.ceil(DROPS_PER_PIXEL * size) }, () => {
    const radius = Math.max(
      MIN_DROP_RADIUS,
      Math.sqrt(size) * (min + (max - min) * random() ** SMALL_DROPS_BIAS)
    );
    const spread = SPREAD * Math.sqrt(-2 * Math.log(1 - inside * random()));
    const distance = spread * Math.max(0, size / 2 - radius);
    const angle = random() * Math.PI * 2;
    return {
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      radius,
    };
  });
};

/** Dibuja una salpicadura en un canvas cuadrado de `side` píxeles. */
export const drawSpatter = (
  ctx: CanvasRenderingContext2D,
  side: number,
  { size, variant }: { size: number; variant: number },
  { r, g, b }: Rgba
) => {
  const scale = side / size;
  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.beginPath();
  for (const drop of spatterDrops(size, variant)) {
    const x = side / 2 + drop.x * scale;
    const y = side / 2 + drop.y * scale;
    const radius = drop.radius * scale;
    ctx.moveTo(x + radius, y);
    ctx.arc(x, y, radius, 0, Math.PI * 2);
  }
  ctx.fill();
};
