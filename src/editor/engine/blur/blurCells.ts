import { get2dContext } from "../../../lib/canvas";
import type { PixelRect } from "../webgl/tiles";
import { kernelSteps, type BlurGrid } from "./blurGrid";

/** Pinta lo que se desenfoca; `ctx` ya está en píxeles del documento. */
export type DrawSharp = (ctx: CanvasRenderingContext2D) => void;

export interface BlurJob {
  grid: BlurGrid;
  /** Las celdas de `grid` que se desenfocan. */
  cells: PixelRect;
  draw: DrawSharp;
  /**
   * Lo que mide un píxel de lo que pinta `draw`, en píxeles del documento: más
   * de 1 si parte de una copia ya reducida (`ReducedCopies`).
   */
  sourcePixel?: number;
  /** Donde queda el resultado, que toma el tamaño de `cells`. */
  into: HTMLCanvasElement;
}

/** Los canvas de los pasos intermedios, que se usan una y otra vez. */
export type BlurScratch = HTMLCanvasElement[];

/**
 * El contexto de `canvas`, de `width` × `height` justos, vacío y sin
 * transformar. Con un canvas más grande, al ampliar su esquina el navegador
 * mezclaría en el borde lo vacío de al lado.
 */
export const cleanContext = (
  canvas: HTMLCanvasElement,
  width: number,
  height: number
) => {
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = get2dContext(canvas);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  // Al reducir a la mitad, el suavizado normal ya promedia cada 2 × 2 píxeles.
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "low";
  ctx.clearRect(0, 0, width, height);
  return ctx;
};

/**
 * Por cuánto es más grande que la copia reducida cada paso hasta llegar a
 * ella (p. ej. 4, 2 y 1). Al primero se dibuja lo de partida, reducido a la
 * mitad como mucho, y cada uno de los siguientes es la mitad justa del
 * anterior: de golpe, los detalles finos dejarían "dientes". Todos los pasos
 * caen en la cuadrícula de celdas del documento: la zona de una caja sale
 * igual que en la copia entera, y no tiembla al arrastrarla.
 */
const reductionFactors = (reduction: number) => {
  const halvings = Math.max(0, Math.ceil(Math.log2(reduction / 2)));
  return Array.from({ length: halvings + 1 }, (_, i) => 2 ** (halvings - i));
};

/**
 * Desenfoca una parte del documento y la deja en `into`, reducida: un píxel
 * por celda. Para verla, se amplía (`drawBlurredCells`).
 *
 * Solo dibuja unos canvas en otros: lo hace la GPU, sin leer píxeles (el
 * filtro de Konva los lee, y con 5 cajas tardaba 30 ms) y en todos los
 * navegadores (`ctx.filter` está desactivado en Safari).
 */
export const blurCells = (
  { grid, cells, draw, sourcePixel = 1, into }: BlurJob,
  scratch: BlurScratch
) => {
  const { cellWidth, cellHeight, sigma, reach } = grid;
  const { width, height } = cells;
  const canvasAt = (index: number) =>
    (scratch[index] ??= document.createElement("canvas"));

  let small = canvasAt(1);
  const reduction = Math.max(cellWidth, cellHeight) / sourcePixel;
  reductionFactors(reduction).forEach((factor, index) => {
    const target = canvasAt(1 + index);
    const ctx = cleanContext(target, width * factor, height * factor);
    if (index === 0) {
      ctx.save();
      ctx.scale(factor / cellWidth, factor / cellHeight);
      ctx.translate(-cells.x * cellWidth, -cells.y * cellHeight);
      draw(ctx);
      ctx.restore();
    } else {
      ctx.drawImage(small, 0, 0, width * factor, height * factor);
    }
    small = target;
  });

  const steps = kernelSteps(sigma, reach);
  /** Una pasada: las copias desplazadas en horizontal (o en vertical). */
  const spread = (
    source: HTMLCanvasElement,
    target: HTMLCanvasElement,
    isHorizontal: boolean
  ) => {
    const ctx = cleanContext(target, width, height);
    const copyAt = (offset: number) =>
      ctx.drawImage(
        source,
        isHorizontal ? offset : 0,
        isHorizontal ? 0 : offset
      );
    copyAt(0);
    for (const { offset, alphas } of steps) {
      ctx.globalAlpha = alphas[0];
      copyAt(offset);
      ctx.globalAlpha = alphas[1];
      copyAt(-offset);
    }
    ctx.globalAlpha = 1;
  };
  spread(small, canvasAt(0), true);
  spread(canvasAt(0), into, false);
};

/**
 * Pinta en `ctx` (en píxeles del documento) las celdas desenfocadas que dejó
 * `blurCells` en `blurred`, a su tamaño y en su sitio.
 */
export const drawBlurredCells = (
  ctx: CanvasRenderingContext2D,
  blurred: HTMLCanvasElement,
  cells: PixelRect,
  { cellWidth, cellHeight }: BlurGrid
) => {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    blurred,
    cells.x * cellWidth,
    cells.y * cellHeight,
    cells.width * cellWidth,
    cells.height * cellHeight
  );
  ctx.restore();
};
