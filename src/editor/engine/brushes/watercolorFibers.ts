import { boxBlur } from "./grainNoise";
import { PAPER_SIZE } from "./paperGrain";
import { createRandom } from "./random";

const PAPER_MASK = PAPER_SIZE - 1;

/** Semilla fija: las fibras son las mismas en el lienzo, al deshacer y al exportar. */
const FIBER_SEED = 0xf1be;
/** Cuántas fibras y de qué largo, en texels del papel. */
const FIBER_COUNT = 300;
const FIBER_LENGTH = { min: 24, max: 72 };
/** Cuánto se tuerce una fibra, como mucho, en cada medio texel (radianes). */
const FIBER_BEND = 0.15;

/**
 * Las fibras del papel de la acuarela: pocas, largas y algo curvas, de 0 a
 * 255 (`PAPER_SIZE` × `PAPER_SIZE`; se repiten sin costuras, como el papel).
 * El pigmento se queda un poco más en ellas: se ven como pelos algo más
 * oscuros dentro de la pintura.
 */
export const createWatercolorFibers = () => {
  const random = createRandom(FIBER_SEED);
  const fibers = new Float32Array(PAPER_SIZE * PAPER_SIZE);
  for (let fiber = 0; fiber < FIBER_COUNT; fiber++) {
    let x = random() * PAPER_SIZE;
    let y = random() * PAPER_SIZE;
    let angle = random() * Math.PI * 2;
    const length =
      FIBER_LENGTH.min + random() * (FIBER_LENGTH.max - FIBER_LENGTH.min);
    const strength = 0.5 + 0.5 * random();
    // De medio en medio texel, para no saltarse ninguno. Los bordes dan la
    // vuelta (`& PAPER_MASK`, también con índices negativos).
    for (let step = 0; step < length * 2; step++) {
      const index =
        (Math.floor(y) & PAPER_MASK) * PAPER_SIZE +
        (Math.floor(x) & PAPER_MASK);
      fibers[index] = Math.max(fibers[index], strength);
      angle += (random() - 0.5) * FIBER_BEND;
      x += Math.cos(angle) / 2;
      y += Math.sin(angle) / 2;
    }
  }
  const soft = boxBlur(fibers, PAPER_SIZE, 1);
  const strongest = soft.reduce((max, value) => Math.max(max, value), 0);
  return Uint8Array.from(soft, (value) =>
    Math.round((value / strongest) * 255)
  );
};
