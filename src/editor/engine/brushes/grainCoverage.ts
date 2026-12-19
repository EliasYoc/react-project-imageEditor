import type { GrainFill } from "./presets";

/**
 * Media anchura del paso del papel al grafito, en alturas del papel (0–1):
 * sin ella, cada poro sería un píxel de borde duro.
 */
const EDGE = 0.06;
/** Los relieves más altos reciben algo más de grafito: el relleno no queda plano. */
const PEAK_SHADE = 0.15;
/**
 * Intensidad por debajo de la cual el grafito se desvanece: sin esto, el
 * borde de los sellos (intensidad casi 0) dejaría un velo de puntos sueltos.
 */
const FADE_BELOW = 0.06;

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * Opacidad (0–255) que deja el grafito según la intensidad del trazo en el
 * píxel (0–255) y la altura del papel (0–255): `table[(intensidad << 8) | grano]`.
 *
 * El grafito se queda donde el relieve del papel pasa de `1 − reach × intensidad`.
 * Como el papel está ecualizado (todas las alturas son igual de frecuentes),
 * con intensidad `i` se cubre más o menos una parte `reach × i` del papel:
 * con poca presión, solo los relieves; con mucha, casi todo. Además, con poca
 * intensidad el depósito es más claro (`lightTone`).
 */
export const createCoverageTable = ({ reach, lightTone }: GrainFill) => {
  const table = new Uint8Array(256 * 256);
  // Intensidad 0: no hay trazo, opacidad 0 (la tabla ya empieza a 0).
  for (let level = 1; level < 256; level++) {
    const intensity = level / 255;
    const threshold = 1 - reach * intensity ** 0.55;
    const tone =
      (lightTone + (1 - lightTone) * intensity) *
      Math.min(1, intensity / FADE_BELOW);
    for (let grain = 0; grain < 256; grain++) {
      const height = (grain + 0.5) / 256;
      const cover = smoothstep(threshold - EDGE, threshold + EDGE, height);
      const shade = 1 - PEAK_SHADE + PEAK_SHADE * height;
      table[(level << 8) | grain] = Math.round(255 * cover * tone * shade);
    }
  }
  return table;
};

/** Una tabla por cada forma de llenar el papel (cada preset tiene la suya). */
const tables = new Map<GrainFill, Uint8Array>();

export const getCoverageTable = (fill: GrainFill) => {
  let table = tables.get(fill);
  if (!table) {
    table = createCoverageTable(fill);
    tables.set(fill, table);
  }
  return table;
};
