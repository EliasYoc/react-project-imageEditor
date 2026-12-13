import { createCanvas, get2dContext } from "../../../lib/canvas";
import type { Size } from "../../model/types";
import { createRandom } from "../brushes/random";

const TILE_SIZE = 128;

/** Semilla fija: el grano es el mismo en el lienzo y al exportar. */
const GRAIN_SEED = 0x67a1;

/** Lado de cada grano, en proporción del lado mayor del documento. */
const GRAIN_CELL = 1 / 1000;

/** Opacidad del grano con «Grano» al máximo. */
const MAX_GRAIN_ALPHA = 0.35;

let grainTile: HTMLCanvasElement | null = null;

/**
 * Tesela de ruido: cada píxel es blanco o negro con una opacidad al azar
 * (más a menudo baja que alta). Pintada encima, aclara u oscurece un poco
 * cada punto. Se crea una vez.
 */
const getGrainTile = () => {
  if (grainTile) return grainTile;
  const tile = createCanvas({ width: TILE_SIZE, height: TILE_SIZE });
  const ctx = get2dContext(tile);
  const image = ctx.createImageData(TILE_SIZE, TILE_SIZE);
  const random = createRandom(GRAIN_SEED);
  for (let index = 0; index < image.data.length; index += 4) {
    // Entre −1 y 1, con forma de triángulo: un grano más fino que el uniforme.
    const value = random() + random() - 1;
    const shade = value > 0 ? 255 : 0;
    image.data[index] = shade;
    image.data[index + 1] = shade;
    image.data[index + 2] = shade;
    image.data[index + 3] = Math.round(Math.abs(value) * 255);
  }
  ctx.putImageData(image, 0, 0);
  grainTile = tile;
  return tile;
};

/**
 * Pinta grano encima de lo que ya hay en `ctx`, solo donde hay algo
 * (`source-atop`: no ensucia una base transparente). El tamaño del grano va
 * en proporción del documento, así que el lienzo y la exportación a otra
 * resolución se ven igual.
 */
export const paintGrain = (
  ctx: CanvasRenderingContext2D,
  amount: number,
  { width, height }: Size
) => {
  const pattern = ctx.createPattern(getGrainTile(), "repeat");
  if (!pattern) return;
  const cell = Math.max(width, height) * GRAIN_CELL;
  pattern.setTransform(new DOMMatrix().scaleSelf(cell, cell));
  ctx.save();
  ctx.globalAlpha = amount * MAX_GRAIN_ALPHA;
  ctx.globalCompositeOperation = "source-atop";
  // Sin suavizar: en la CPU, ampliar la tesela suavizada tarda el triple
  // (45 ms a 1080 × 1920), y en el ruido no se nota la diferencia.
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
};
