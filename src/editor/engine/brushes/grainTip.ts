import { boxBlur, standardize, whiteNoise } from "./grainNoise";
import { clamp01 } from "./pressure";
import { createRandom } from "./random";

/** Lado de la textura de la punta, en texels (potencia de 2, por los mipmaps). */
export const TIP_SIZE = 128;

/**
 * Canales de cada texel de la punta, seguidos:
 *
 * - **R:** lo que deja la punta (lo que aprieta, con sus motas).
 * - **G:** lo adentro de su forma que cae el texel: 1 en el centro y 0 en el
 *   borde de la forma. La acuarela lo usa para su borde oscuro.
 */
export const TIP_CHANNELS = 2;

const TIP_SEED = 0x71b3;
/** Otra semilla para la forma: así no cambia el ruido de las motas. */
const OUTLINE_SEED = 0x2c5d;

/**
 * Cuánto se mete el borde de la punta, como mucho, con toda la rugosidad (en
 * proporción al radio).
 */
const EDGE_WOBBLE = 0.12;

/**
 * Cuánto se mete el borde de la forma en sus entradas más hondas, con toda
 * la irregularidad (en proporción al radio).
 */
export const OUTLINE_INDENT = 0.5;

/** Las ondas que forman el contorno: de cuántos lóbulos a cuántos. */
const OUTLINE_LOBES = { min: 2, max: 12 };

/** Direcciones en que se busca lo más afuera y lo más adentro del contorno. */
const OUTLINE_SAMPLES = 1024;

/** Cómo es la punta de un pincel de grano. */
export interface GrainTipShape {
  /** Parte del radio con la tinta plena; después cae suave hasta el borde (0–1). */
  hardness: number;
  /**
   * Cuánto la roe el ruido (0–1): con más, motas más marcadas y el borde más
   * irregular. Las motas dejan vetas en la dirección del trazo.
   */
  roughness: number;
  /**
   * Cuánto se aparta su forma del círculo (0–1): con más, una mancha con
   * entradas y salientes, como una gota. Con 0, un disco.
   */
  irregularity: number;
}

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

/** Las ondas que forman el contorno de la punta. */
interface OutlineWaves {
  /** Su suma en la dirección `angle`. */
  at: (angle: number) => number;
  /** Lo más alto y lo más bajo de la suma en toda la vuelta. */
  highest: number;
  lowest: number;
}

/**
 * Una suma de ondas alrededor del círculo, de `OUTLINE_LOBES.min` a `.max`
 * lóbulos, con fases al azar (siempre las mismas: salen de `OUTLINE_SEED`)
 * y más bajas cuantos más lóbulos tienen: unas pocas entradas grandes y
 * otras pequeñas, como el borde de una gota. Al dar la vuelta entera, se
 * cierra sola, sin costura.
 */
const createOutlineWaves = (): OutlineWaves => {
  const random = createRandom(OUTLINE_SEED);
  const waves: { lobes: number; amplitude: number; phase: number }[] = [];
  for (let lobes = OUTLINE_LOBES.min; lobes <= OUTLINE_LOBES.max; lobes++) {
    waves.push({ lobes, amplitude: 1 / lobes, phase: random() * Math.PI * 2 });
  }
  const at = (angle: number) =>
    waves.reduce(
      (sum, { lobes, amplitude, phase }) =>
        sum + amplitude * Math.sin(lobes * angle + phase),
      0
    );
  const samples = Array.from({ length: OUTLINE_SAMPLES }, (_, index) =>
    at((index / OUTLINE_SAMPLES) * Math.PI * 2)
  );
  return { at, highest: Math.max(...samples), lowest: Math.min(...samples) };
};

let outlineWaves: OutlineWaves | null = null;

/** Se calculan una vez: `tipSizeScale` las usa con cada sello. */
const getOutlineWaves = () => (outlineWaves ??= createOutlineWaves());

/**
 * El contorno de la forma: su radio en cada dirección, en proporción al de
 * un disco (1 = lo más afuera que llega). Los salientes llegan a 1, y las
 * entradas más hondas, a 1 − `irregularity` × `OUTLINE_INDENT`.
 */
const createOutline = (irregularity: number) => {
  if (irregularity === 0) return () => 1;
  const { at, highest, lowest } = getOutlineWaves();
  const indent = irregularity * OUTLINE_INDENT;
  // Entre dos muestras, la suma puede pasar un poco de la más alta: sin el
  // mínimo, un saliente se saldría de la textura.
  return (angle: number) =>
    Math.min(1, 1 - (indent * (highest - at(angle))) / (highest - lowest));
};

/**
 * Por cuánto se multiplica el radio del sello para que su forma mida, de
 * media, lo que el disco: con entradas, la mancha llena menos, y el trazo
 * saldría más fino. La media de las ondas en toda la vuelta es 0, así que
 * la del contorno sale de lo más alto y lo más bajo.
 */
export const tipSizeScale = ({ irregularity }: GrainTipShape) => {
  if (irregularity === 0) return 1;
  const { highest, lowest } = getOutlineWaves();
  const meanReach =
    1 - (irregularity * OUTLINE_INDENT * highest) / (highest - lowest);
  return 1 / meanReach;
};

/**
 * La textura de la punta, con `TIP_CHANNELS` canales por texel (0–255): un
 * disco o una mancha (`irregularity`) de borde suave, roído por ruido, con
 * motas más cargadas de grafito. Su borde queda a 0: al girar el sello no se
 * ve el cuadrado.
 */
export const createGrainTip = ({
  hardness,
  roughness,
  irregularity,
}: GrainTipShape) => {
  const random = createRandom(TIP_SEED);
  const grit = standardize(boxBlur(whiteNoise(TIP_SIZE, random), TIP_SIZE, 1));
  const phases = [random(), random(), random()].map(
    (value) => value * Math.PI * 2
  );
  const outline = createOutline(irregularity);
  const center = TIP_SIZE / 2;
  // Un texel de margen hasta el borde de la textura.
  const radius = center - 1;
  const tip = new Uint8Array(TIP_SIZE * TIP_SIZE * TIP_CHANNELS);
  for (let y = 0; y < TIP_SIZE; y++) {
    for (let x = 0; x < TIP_SIZE; x++) {
      const dx = x + 0.5 - center;
      const dy = y + 0.5 - center;
      const distance = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const reach = outline(angle);
      // 0–1: el borde se mete más o menos según el ángulo.
      const wobble =
        0.5 +
        (Math.sin(3 * angle + phases[0]) +
          Math.sin(5 * angle + phases[1]) +
          Math.sin(7 * angle + phases[2])) /
          6;
      const edge = radius * reach * (1 - EDGE_WOBBLE * roughness * wobble);
      const profile = 1 - smoothstep(hardness, 1, distance / edge);
      const index = y * TIP_SIZE + x;
      const ink = clamp01(1 - roughness * (0.5 - 0.3 * grit[index]));
      tip[index * TIP_CHANNELS] = Math.round(255 * profile * ink);
      // Con la forma que llega al borde del sello (no al de la tinta, un
      // texel antes): con un disco, es lo que se calculaba antes en el shader.
      const inside = clamp01(1 - distance / (center * reach));
      tip[index * TIP_CHANNELS + 1] = Math.round(255 * inside);
    }
  }
  return tip;
};
