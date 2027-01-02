import type { Size } from "../editor/model/types";

/** Cambia el tamaño de un canvas (en píxeles enteros); queda vacío. */
export const resizeCanvas = (
  canvas: HTMLCanvasElement,
  { width, height }: Size
) => {
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
};

/** Canvas fuera del documento con el tamaño indicado (en píxeles enteros). */
export const createCanvas = (size: Size): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  resizeCanvas(canvas, size);
  return canvas;
};

/**
 * Contexto 2D de un canvas; falla con un mensaje claro si no se puede crear.
 * `settings` solo cuenta la primera vez que se pide el contexto.
 */
export const get2dContext = (
  canvas: HTMLCanvasElement,
  settings?: CanvasRenderingContext2DSettings
) => {
  const ctx = canvas.getContext("2d", settings);
  if (!ctx) throw new Error("El navegador no pudo crear un contexto 2D");
  return ctx;
};

/** Prepara el canvas para dibujar en píxeles CSS, nítido en pantallas densas. */
export const prepareCanvas = (
  canvas: HTMLCanvasElement,
  width: number,
  height: number
) => {
  const ratio = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(width * ratio);
  const pixelHeight = Math.round(height * ratio);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  return context;
};

/** Versión con promesa de `canvas.toBlob`. */
export const canvasToBlob = (
  canvas: HTMLCanvasElement,
  mimeType = "image/png",
  quality?: number
) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error("No se pudo exportar la imagen")),
      mimeType,
      quality
    );
  });
