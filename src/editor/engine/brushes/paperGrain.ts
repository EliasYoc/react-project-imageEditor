import { boxBlur, equalize, standardize, whiteNoise } from "./grainNoise";
import { createRandom, type Random } from "./random";

/**
 * Lado de la textura del papel, en texels. Se repite sin costuras; con 512
 * no se nota que se repite.
 */
export const PAPER_SIZE = 512;
const PAPER_MASK = PAPER_SIZE - 1;

/** Semilla fija: el papel es el mismo en el lienzo, al deshacer y al exportar. */
const PAPER_SEED = 0x9a7e;

/** Lado de la celda de cada grano del papel, en texels (divide a `PAPER_SIZE`). */
const TOOTH_SIZE = 4;
/**
 * Radio de cada grano, en proporción al lado de su celda: como la celda, para
 * que entre granos no queden huecos grandes.
 */
const TOOTH_REACH = 1;
/** Fibras del papel: cuántas y de qué largo (en texels). */
const FIBER_COUNT = 2400;
const FIBER_LENGTH = { min: 5, max: 16 };
/** Periodo de la variación suave del papel, en texels (divide a `PAPER_SIZE`). */
const WAVE_PERIOD = 64;

/** Peso de cada capa en la altura del papel (todas con la misma variación). */
const LAYER_WEIGHTS = { grit: 1, tooth: 0.7, fibers: 0.35, waves: 0.25 };

/**
 * La forma de un grano (una cúpula de altura 1): su altura en cada texel del
 * cuadrado de lado `side` que la contiene, con el centro en el del cuadrado.
 */
const createDome = () => {
  const reach = TOOTH_SIZE * TOOTH_REACH;
  const span = Math.floor(reach);
  const side = span * 2 + 1;
  const heights = new Float32Array(side * side);
  for (let dy = -span; dy <= span; dy++) {
    for (let dx = -span; dx <= span; dx++) {
      heights[(dy + span) * side + dx + span] = Math.max(
        0,
        1 - (dx * dx + dy * dy) / (reach * reach)
      );
    }
  }
  return { span, side, heights };
};

/**
 * Los granos del papel: una cúpula de altura al azar en un texel al azar de
 * cada celda. Cada texel se queda con la más alta de las que le llegan; entre
 * cúpulas lejanas quedan huecos. Los bordes dan la vuelta (`& PAPER_MASK`,
 * también con índices negativos).
 */
const createTooth = (random: Random) => {
  const cells = PAPER_SIZE / TOOTH_SIZE;
  const { span, side, heights } = createDome();
  const tooth = new Float32Array(PAPER_SIZE * PAPER_SIZE);
  for (let row = 0; row < cells; row++) {
    for (let column = 0; column < cells; column++) {
      const left =
        column * TOOTH_SIZE + Math.floor(random() * TOOTH_SIZE) - span;
      const top = row * TOOTH_SIZE + Math.floor(random() * TOOTH_SIZE) - span;
      const height = 0.5 + 0.5 * random();
      for (let y = 0; y < side; y++) {
        const rowStart = ((top + y) & PAPER_MASK) * PAPER_SIZE;
        for (let x = 0; x < side; x++) {
          const value = height * heights[y * side + x];
          const index = rowStart + ((left + x) & PAPER_MASK);
          if (value > tooth[index]) tooth[index] = value;
        }
      }
    }
  }
  return tooth;
};

/** Fibras finas del papel: trazos cortos y rectos en cualquier dirección. */
const createFibers = (random: Random) => {
  const fibers = new Float32Array(PAPER_SIZE * PAPER_SIZE);
  for (let fiber = 0; fiber < FIBER_COUNT; fiber++) {
    const startX = random() * PAPER_SIZE;
    const startY = random() * PAPER_SIZE;
    const angle = random() * Math.PI;
    const length =
      FIBER_LENGTH.min + random() * (FIBER_LENGTH.max - FIBER_LENGTH.min);
    const strength = 0.5 + 0.5 * random();
    // De medio en medio texel, para no saltarse ninguno.
    const stepX = Math.cos(angle) / 2;
    const stepY = Math.sin(angle) / 2;
    for (let step = 0; step < length * 2; step++) {
      const x = Math.floor(startX + stepX * step) & PAPER_MASK;
      const y = Math.floor(startY + stepY * step) & PAPER_MASK;
      const index = y * PAPER_SIZE + x;
      fibers[index] = Math.max(fibers[index], strength);
    }
  }
  return boxBlur(fibers, PAPER_SIZE, 1);
};

const smoothStep = (t: number) => t * t * (3 - 2 * t);

/** Variación suave a gran escala: zonas del papel con más o menos relieve. */
const createWaves = (random: Random) => {
  const lattice = PAPER_SIZE / WAVE_PERIOD;
  const values = whiteNoise(lattice, random);
  // `lattice` es potencia de 2: `& (lattice - 1)` da la vuelta.
  const at = (column: number, row: number) =>
    values[(row & (lattice - 1)) * lattice + (column & (lattice - 1))];
  const waves = new Float32Array(PAPER_SIZE * PAPER_SIZE);
  for (let y = 0; y < PAPER_SIZE; y++) {
    const v = y / WAVE_PERIOD;
    const row = Math.floor(v);
    const fy = smoothStep(v - row);
    for (let x = 0; x < PAPER_SIZE; x++) {
      const u = x / WAVE_PERIOD;
      const column = Math.floor(u);
      const fx = smoothStep(u - column);
      const top =
        at(column, row) + (at(column + 1, row) - at(column, row)) * fx;
      const bottom =
        at(column, row + 1) +
        (at(column + 1, row + 1) - at(column, row + 1)) * fx;
      waves[y * PAPER_SIZE + x] = top + (bottom - top) * fy;
    }
  }
  return waves;
};

/**
 * Genera el papel: la altura (0–255) de cada texel, ecualizada. Suma granos
 * de unos 5 texels, una arenilla fina, fibras y una variación suave.
 */
export const createPaperGrain = () => {
  const random = createRandom(PAPER_SEED);
  const height = new Float32Array(PAPER_SIZE * PAPER_SIZE);
  const addLayer = (layer: Float32Array, weight: number) => {
    const standard = standardize(layer);
    for (let index = 0; index < height.length; index++) {
      height[index] += weight * standard[index];
    }
  };
  addLayer(createTooth(random), LAYER_WEIGHTS.tooth);
  addLayer(
    boxBlur(whiteNoise(PAPER_SIZE, random), PAPER_SIZE, 1),
    LAYER_WEIGHTS.grit
  );
  addLayer(createFibers(random), LAYER_WEIGHTS.fibers);
  addLayer(createWaves(random), LAYER_WEIGHTS.waves);
  return equalize(height);
};

let paper: Uint8Array | null = null;

/** El papel, que se genera la primera vez que se usa y se guarda. */
export const getPaperGrain = () => (paper ??= createPaperGrain());
