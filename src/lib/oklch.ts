/**
 * Conversión entre sRGB y OKLCH (claridad, croma y tono), que aclara u
 * oscurece un color sin que cambie su tono; en HSL, dos colores con la misma
 * claridad se ven muy distintos. Son las fórmulas de su autor
 * (https://bottosson.github.io/posts/oklab/), las mismas que usa `oklch()` en
 * CSS.
 */

/** Canales de 0 a 255. */
export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Oklch {
  /** Claridad, de 0 (negro) a 1 (blanco). */
  lightness: number;
  /** Croma: 0 es gris; los colores más vivos rondan 0,3. */
  chroma: number;
  /** Tono, en radianes. */
  hue: number;
}

/** Cuánto puede salirse un canal (de 0 a 1) sin que se note: el redondeo. */
const GAMUT_TOLERANCE = 0.0005;
/** Vueltas de la búsqueda del croma: la última afina menos de 0,0001. */
const CHROMA_STEPS = 12;

const toLinear = (value: number) => {
  const channel = value / 255;
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
};

const toByte = (linear: number) => {
  const channel = Math.min(1, Math.max(0, linear));
  return Math.round(
    255 *
      (channel <= 0.0031308
        ? channel * 12.92
        : 1.055 * channel ** (1 / 2.4) - 0.055)
  );
};

export const toOklch = (color: Rgb): Oklch => {
  const r = toLinear(color.r);
  const g = toLinear(color.g);
  const b = toLinear(color.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const greenRed = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const blueYellow = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    lightness: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    chroma: Math.hypot(greenRed, blueYellow),
    hue: Math.atan2(blueYellow, greenRed),
  };
};

/** Los canales en luz lineal; fuera de 0 a 1, la pantalla no puede pintarlo. */
const toLinearRgb = ({ lightness, chroma, hue }: Oklch) => {
  const greenRed = chroma * Math.cos(hue);
  const blueYellow = chroma * Math.sin(hue);
  const l =
    (lightness + 0.3963377774 * greenRed + 0.2158037573 * blueYellow) ** 3;
  const m =
    (lightness - 0.1055613458 * greenRed - 0.0638541728 * blueYellow) ** 3;
  const s =
    (lightness - 0.0894841775 * greenRed - 1.291485548 * blueYellow) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};

const isPaintable = (color: Oklch) =>
  toLinearRgb(color).every(
    (channel) => channel >= -GAMUT_TOLERANCE && channel <= 1 + GAMUT_TOLERANCE
  );

/**
 * El color en sRGB. Si no se puede pintar tan vivo con esa claridad, sale con
 * el croma más alto que sí: el tono y la claridad no cambian.
 */
export const fromOklch = (color: Oklch): Rgb => {
  let { chroma } = color;
  if (!isPaintable(color)) {
    let [low, high] = [0, chroma];
    for (let step = 0; step < CHROMA_STEPS; step++) {
      const middle = (low + high) / 2;
      if (isPaintable({ ...color, chroma: middle })) low = middle;
      else high = middle;
    }
    chroma = low;
  }
  const [r, g, b] = toLinearRgb({ ...color, chroma }).map(toByte);
  return { r, g, b };
};
