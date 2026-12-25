import { createCanvas, get2dContext } from "../../../lib/canvas";
import { loadImageElement } from "../../../lib/loadImageElement";
import { PAPER_SIZE } from "./paperGrain";

/**
 * Lee las alturas de un papel de verdad: una imagen en gris de
 * `PAPER_SIZE` × `PAPER_SIZE` (preparada con scripts/prepare-paper.js), una
 * altura por píxel, de 0 a 255.
 */
export const readPaperHeights = async (url: string) => {
  const image = await loadImageElement(url);
  if (image.width !== PAPER_SIZE || image.height !== PAPER_SIZE) {
    throw new Error(
      `El papel mide ${image.width} × ${image.height}, no ${PAPER_SIZE} × ${PAPER_SIZE}`
    );
  }
  const canvas = createCanvas({ width: PAPER_SIZE, height: PAPER_SIZE });
  const ctx = get2dContext(canvas, { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const rgba = ctx.getImageData(0, 0, PAPER_SIZE, PAPER_SIZE).data;
  // Es gris: basta con el rojo.
  const heights = new Uint8Array(PAPER_SIZE * PAPER_SIZE);
  for (let index = 0; index < heights.length; index++) {
    heights[index] = rgba[index * 4];
  }
  return heights;
};
