import { createCanvas, get2dContext } from "../../../lib/canvas";
import { loadImageElement } from "../../../lib/loadImageElement";
import type { PhotoCrop, Size } from "../../model/types";

/*
 * Las fotos de los marcos, recortadas en cuadrado. La foto original solo se
 * abre para recortarla: abierta, una de 12 MP ocupa 48 MB, y el cuadrado, 4.
 */

/** El lado máximo del cuadrado que se guarda para el lienzo, en píxeles. */
const MAX_CANVAS_SIDE = 1024;
/** Los recortes de una misma foto que se guardan (para deshacer sin esperar). */
const MAX_CROPS_PER_PHOTO = 3;

/** El cuadrado de la foto que se ve, en píxeles de la foto. */
export const croppedSquare = (
  { width, height }: Size,
  { x, y, zoom }: PhotoCrop
) => {
  const side = Math.min(width, height) / zoom;
  return { x: (width - side) * x, y: (height - side) * y, side };
};

/** Recorta la foto en un canvas de `maxSide` como mucho, sin ampliarla. */
const cropPhoto = (
  photo: HTMLImageElement,
  crop: PhotoCrop,
  maxSide: number
) => {
  const size = { width: photo.naturalWidth, height: photo.naturalHeight };
  const { x, y, side } = croppedSquare(size, crop);
  const outputSide = Math.max(1, Math.round(Math.min(side, maxSide)));
  const canvas = createCanvas({ width: outputSide, height: outputSide });
  const ctx = get2dContext(canvas);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, x, y, side, side, 0, 0, outputSide, outputSide);
  return canvas;
};

let lastInLine: Promise<unknown> = Promise.resolve();

/**
 * Abre la foto y la recorta. Van de una en una: con varias fotos grandes
 * abiertas a la vez, un móvil puede quedarse sin memoria.
 */
const openAndCrop = (src: string, crop: PhotoCrop, maxSide: number) => {
  const cropping = lastInLine.then(async () =>
    cropPhoto(await loadImageElement(src), crop, maxSide)
  );
  // Un fallo es de quien la pidió: la siguiente sigue igual.
  lastInLine = cropping.catch(() => undefined);
  return cropping;
};

interface CachedCrop {
  loading: Promise<HTMLCanvasElement>;
  /** null mientras se recorta. */
  photo: HTMLCanvasElement | null;
}

/** Los recortes para el lienzo, por foto; el usado hace menos, el último. */
const cropsBySource = new Map<string, Map<string, CachedCrop>>();

const cropKey = ({ x, y, zoom }: PhotoCrop) => [x, y, zoom].join();

/** La foto de un marco, recortada para el lienzo. Se recorta una sola vez. */
export const loadFramePhoto = (src: string, crop: PhotoCrop) => {
  const crops = cropsBySource.get(src) ?? new Map<string, CachedCrop>();
  cropsBySource.set(src, crops);
  const key = cropKey(crop);
  let cached = crops.get(key);
  if (cached) {
    crops.delete(key);
  } else {
    const created: CachedCrop = {
      photo: null,
      loading: openAndCrop(src, crop, MAX_CANVAS_SIDE).then(
        (photo) => (created.photo = photo),
        (error: unknown) => {
          // Un fallo no se guarda: la próxima vez se vuelve a intentar.
          if (crops.get(key) === created) crops.delete(key);
          throw error;
        }
      ),
    };
    cached = created;
  }
  crops.set(key, cached);
  for (const oldest of crops.keys()) {
    if (crops.size <= MAX_CROPS_PER_PHOTO) break;
    crops.delete(oldest);
  }
  return cached.loading;
};

/** La foto recortada, si ya está lista (sin esperar). */
export const getFramePhoto = (src: string, crop: PhotoCrop) =>
  cropsBySource.get(src)?.get(cropKey(crop))?.photo ?? null;

/** Olvida los recortes de una foto que ya no usa ningún marco. */
export const releaseFramePhotos = (src: string) => {
  cropsBySource.delete(src);
};
