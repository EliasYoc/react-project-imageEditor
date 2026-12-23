import { ensureFont, isFontReady } from "../fontLoader";
import { MUSIC_CARD_FONTS, type CardCover } from "./cardDrawing";
import { pickCoverColors } from "./musicCardPalette";

/**
 * El lado más largo con que se guarda la carátula: la Polaroid, la más
 * grande, mide 154 unidades; al exportar, unas 4 veces más.
 */
const MAX_COVER = 1024;
/** La carátula reducida de la que salen sus colores y el desenfoque. */
const SAMPLE = 32;
/** Ampliada desde este tamaño, la carátula parece desenfocada. */
const BLUR = 8;

const covers = new WeakMap<Blob, Promise<CardCover | null>>();
const readyCovers = new WeakMap<Blob, CardCover | null>();

const scaledCanvas = (
  source: CanvasImageSource,
  width: number,
  height: number
) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Sin canvas 2D para la carátula");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, width, height);
  return { canvas, context };
};

const prepareCover = async (blob: Blob): Promise<CardCover> => {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, MAX_COVER / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const image = scale < 1 ? scaledCanvas(bitmap, width, height).canvas : bitmap;
  if (scale < 1) bitmap.close();

  const sample = scaledCanvas(image, SAMPLE, SAMPLE);
  const pixels = sample.context.getImageData(0, 0, SAMPLE, SAMPLE).data;
  return {
    image,
    blurred: scaledCanvas(sample.canvas, BLUR, BLUR).canvas,
    width,
    height,
    colors: pickCoverColors(pixels),
  };
};

/**
 * La carátula lista para pintar en la tarjeta, con sus colores. Se prepara
 * una vez por archivo. null si no se puede abrir: la tarjeta sale como sin
 * carátula.
 */
export const loadMusicCardCover = (blob: Blob) => {
  let cover = covers.get(blob);
  if (!cover) {
    cover = prepareCover(blob)
      .catch(() => null)
      .then((ready) => {
        readyCovers.set(blob, ready);
        return ready;
      });
    covers.set(blob, cover);
  }
  return cover;
};

/**
 * La carátula ya preparada (`loadMusicCardCover`): null si no se pudo abrir,
 * undefined si aún no está.
 */
export const getLoadedMusicCardCover = (blob: Blob) => readyCovers.get(blob);

/** Las fuentes de la tarjeta ya se pueden usar para medir y pintar. */
export const areMusicCardFontsReady = () =>
  MUSIC_CARD_FONTS.every(({ id, weight }) => isFontReady(id, weight));

/**
 * Descarga las fuentes de la tarjeta. Hay que esperarlas antes de pintar: si
 * no, el texto se mide con la fuente de reserva.
 */
export const ensureMusicCardFonts = () =>
  Promise.all(MUSIC_CARD_FONTS.map(({ id, weight }) => ensureFont(id, weight)));
