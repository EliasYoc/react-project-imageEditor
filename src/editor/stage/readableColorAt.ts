import { BLACK, WHITE } from "../elements/boxTextColor";
import { contrastRatio, relativeLuminance } from "../model/color";
import type { Point, Rgba, Size } from "../model/types";
import { editorStore } from "../store/editorStore";
import { drawDocumentSnapshot } from "./documentSnapshot";

/** El lado largo de la miniatura en la que se mira: basta para una media. */
const SNAPSHOT_SIDE = 64;

/** El contraste (WCAG) con que se lee la letra grande. */
const MIN_CONTRAST = 3;

/**
 * Blanco mientras se lea, aunque el negro contraste algo más: sobre una foto
 * de tonos medios (césped, un atardecer) es lo que se espera.
 */
export const whiteIfReadable = (luminance: number): Rgba =>
  contrastRatio(luminance, relativeLuminance(WHITE)) >= MIN_CONTRAST
    ? WHITE
    : BLACK;

const averageLuminance = ({ data }: ImageData) => {
  let sum = 0;
  for (let index = 0; index < data.length; index += 4) {
    const [r, g, b] = data.subarray(index, index + 3);
    sum += relativeLuminance({ r, g, b });
  }
  return sum / (data.length / 4);
};

/**
 * La luminosidad media de lo que se ve ahora en el documento alrededor de
 * `center`, en una zona de `size` (en píxeles del documento). Es null si aún
 * no hay lienzo.
 */
export const luminanceAround = (center: Point, size: Size): number | null => {
  const { canvasSize } = editorStore.getState();
  const scale = SNAPSHOT_SIDE / Math.max(canvasSize.width, canvasSize.height);
  const toPixels = (length: number) => Math.max(1, Math.round(length * scale));
  const snapshot = drawDocumentSnapshot({
    width: toPixels(canvasSize.width),
    height: toPixels(canvasSize.height),
  });
  const context = snapshot?.getContext("2d");
  if (!snapshot || !context) return null;

  const width = Math.min(snapshot.width, toPixels(size.width));
  const height = Math.min(snapshot.height, toPixels(size.height));
  // Con zoom, el centro de la vista puede quedar fuera del documento.
  const startWithin = (middle: number, length: number, limit: number) =>
    Math.min(
      limit - length,
      Math.max(0, Math.round(middle * scale - length / 2))
    );
  const left = startWithin(center.x, width, snapshot.width);
  const top = startWithin(center.y, height, snapshot.height);
  return averageLuminance(context.getImageData(left, top, width, height));
};

/**
 * Blanco o negro: el que se lee sobre lo que se ve ahora en el documento
 * alrededor de `center` (ver `luminanceAround`). Sin lienzo todavía, blanco.
 */
export const readableColorAt = (center: Point, size: Size): Rgba => {
  const luminance = luminanceAround(center, size);
  return luminance === null ? WHITE : whiteIfReadable(luminance);
};
