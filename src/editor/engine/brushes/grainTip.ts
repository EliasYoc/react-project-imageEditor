import { boxBlur, standardize, whiteNoise } from "./grainNoise";
import { clamp01 } from "./pressure";
import { createRandom } from "./random";

/** Lado de la textura de la punta, en texels (potencia de 2, por los mipmaps). */
export const TIP_SIZE = 128;

const TIP_SEED = 0x71b3;

/**
 * Cuánto se mete el borde de la punta, como mucho, con toda la rugosidad (en
 * proporción al radio).
 */
const EDGE_WOBBLE = 0.12;

/** Cómo es la punta de un pincel de grano. */
export interface GrainTipShape {
  /** Parte del radio con la tinta plena; después cae suave hasta el borde (0–1). */
  hardness: number;
  /**
   * Cuánto la roe el ruido (0–1): con más, motas más marcadas y el borde más
   * irregular. Las motas dejan vetas en la dirección del trazo.
   */
  roughness: number;
}

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

/**
 * La textura de la punta (0–255 por texel): un disco de borde suave, roído
 * por ruido, con motas más cargadas de grafito. Su borde queda a 0: al girar
 * el sello no se ve el cuadrado.
 */
export const createGrainTip = ({ hardness, roughness }: GrainTipShape) => {
  const random = createRandom(TIP_SEED);
  const grit = standardize(boxBlur(whiteNoise(TIP_SIZE, random), TIP_SIZE, 1));
  const phases = [random(), random(), random()].map(
    (value) => value * Math.PI * 2
  );
  const center = TIP_SIZE / 2;
  // Un texel de margen hasta el borde de la textura.
  const radius = center - 1;
  const tip = new Uint8Array(TIP_SIZE * TIP_SIZE);
  for (let y = 0; y < TIP_SIZE; y++) {
    for (let x = 0; x < TIP_SIZE; x++) {
      const dx = x + 0.5 - center;
      const dy = y + 0.5 - center;
      const angle = Math.atan2(dy, dx);
      // 0–1: el borde se mete más o menos según el ángulo.
      const wobble =
        0.5 +
        (Math.sin(3 * angle + phases[0]) +
          Math.sin(5 * angle + phases[1]) +
          Math.sin(7 * angle + phases[2])) /
          6;
      const edge = radius * (1 - EDGE_WOBBLE * roughness * wobble);
      const profile = 1 - smoothstep(hardness, 1, Math.hypot(dx, dy) / edge);
      const index = y * TIP_SIZE + x;
      const ink = clamp01(1 - roughness * (0.5 - 0.3 * grit[index]));
      tip[index] = Math.round(255 * profile * ink);
    }
  }
  return tip;
};
