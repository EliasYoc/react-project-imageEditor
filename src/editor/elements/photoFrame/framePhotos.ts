import { createCanvas, get2dContext } from "../../../lib/canvas";
import { loadImageElement } from "../../../lib/loadImageElement";
import type { PhotoCrop, Size } from "../../model/types";

/*
 * Las fotos de los marcos, recortadas en cuadrado. La foto original solo se
 * abre para recortarla: abierta, una de 12 MP ocupa 48 MB, y el cuadrado, 4.
 */

/** El lado máximo del cuadrado que se guarda para el lienzo, en píxeles. */
const MAX_CANVAS_SIDE = 1024;
/** El lado corto de la copia pequeña con la que se mueve la foto en el panel. */
const DRAFT_PHOTO_SIDE = 768;
/** El lado del cuadrado que se ve mientras se mueve. */
const DRAFT_SQUARE_SIDE = 512;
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

const naturalSize = ({ naturalWidth, naturalHeight }: HTMLImageElement) => ({
  width: naturalWidth,
  height: naturalHeight,
});

/** Recorta la foto en un canvas de `maxSide` como mucho, sin ampliarla. */
const cropPhoto = (
  photo: HTMLImageElement,
  crop: PhotoCrop,
  maxSide: number
) => {
  const { x, y, side } = croppedSquare(naturalSize(photo), crop);
  const outputSide = Math.max(1, Math.round(Math.min(side, maxSide)));
  const canvas = createCanvas({ width: outputSide, height: outputSide });
  const ctx = get2dContext(canvas);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, x, y, side, side, 0, 0, outputSide, outputSide);
  return canvas;
};

/** La foto entera, encogida. */
const shrinkPhoto = (photo: HTMLImageElement) => {
  const { width, height } = naturalSize(photo);
  const scale = Math.min(1, DRAFT_PHOTO_SIDE / Math.min(width, height));
  const canvas = createCanvas({ width: width * scale, height: height * scale });
  get2dContext(canvas).drawImage(photo, 0, 0, canvas.width, canvas.height);
  return canvas;
};

let lastInLine: Promise<unknown> = Promise.resolve();

/**
 * Abre la foto y saca de ella un canvas (`copy`). Van de una en una: con
 * varias fotos grandes abiertas a la vez, un móvil puede quedarse sin memoria.
 */
const copyInTurn = (
  src: string,
  copy: (photo: HTMLImageElement) => HTMLCanvasElement
) => {
  const copying = lastInLine.then(async () =>
    copy(await loadImageElement(src))
  );
  // Un fallo es de quien la pidió: la siguiente sigue igual.
  lastInLine = copying.catch(() => undefined);
  return copying;
};

/**
 * La foto de un marco para exportar: de la original, a `maxSide` píxeles de
 * lado como mucho y sin ampliarla. No se guarda.
 */
export const cropOriginalPhoto = (
  src: string,
  crop: PhotoCrop,
  maxSide: number
) => copyInTurn(src, (opened) => cropPhoto(opened, crop, maxSide));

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
      loading: cropOriginalPhoto(src, crop, MAX_CANVAS_SIDE).then(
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

/*
 * Mover o acercar la foto en su panel cambia el recorte muchas veces por
 * segundo, y abrir la original cada vez lo haría ir a tirones. Mientras el
 * panel está abierto hay una copia pequeña de la foto entera: de ella sale lo
 * que se ve al mover, y el recorte nítido se hace al parar.
 */
interface FrameDraft {
  photo: HTMLCanvasElement;
  square: HTMLCanvasElement;
  /** El recorte que hay ahora en `square`; null, ninguno. */
  shownCrop: string | null;
}

/** La foto que se está moviendo (una a la vez); `draft` es null mientras se abre. */
let moving: { src: string; draft: FrameDraft | null } | null = null;

/**
 * Prepara la copia pequeña de una foto para moverla. Devuelve sus medidas,
 * que tienen la forma de la original.
 */
export const openFrameDraft = async (src: string): Promise<Size> => {
  const opening: typeof moving = { src, draft: null };
  moving = opening;
  const photo = await copyInTurn(src, shrinkPhoto);
  const square = createCanvas({
    width: DRAFT_SQUARE_SIDE,
    height: DRAFT_SQUARE_SIDE,
  });
  opening.draft = { photo, square, shownCrop: null };
  return { width: photo.width, height: photo.height };
};

/** Suelta la copia pequeña: el panel se cerró o pasó a otra foto. */
export const closeFrameDraft = () => {
  moving = null;
};

/** Pone en la copia pequeña el recorte que se está eligiendo. */
export const cropFrameDraft = (src: string, crop: PhotoCrop) => {
  if (moving?.src !== src || !moving.draft) return;
  const { photo, square } = moving.draft;
  const { x, y, side } = croppedSquare(photo, crop);
  const ctx = get2dContext(square);
  // Sin borrar, lo transparente de un PNG dejaría ver el recorte anterior.
  ctx.clearRect(0, 0, square.width, square.height);
  ctx.drawImage(photo, x, y, side, side, 0, 0, square.width, square.height);
  moving.draft.shownCrop = cropKey(crop);
};

/** El recorte que se está eligiendo, a partir de la copia pequeña. */
export const getFrameDraft = (src: string, crop: PhotoCrop) =>
  moving?.src === src && moving.draft?.shownCrop === cropKey(crop)
    ? moving.draft.square
    : null;
