import { createBlurBackdrop } from "../../../editor/elements/blurBackdrop";
import { blurLayers, revealBlurred } from "../../../editor/engine/brushes/blur";
import {
  paintBlurMask,
  paintStroke,
} from "../../../editor/engine/brushes/paint";
import { isFillAnimated } from "../../../editor/engine/fill/isFillAnimated";
import { paintFill } from "../../../editor/engine/fill/paintFill";
import {
  copyPhotoForFilter,
  releaseFilterPhoto,
} from "../../../editor/engine/filters/filterWebGl";
import {
  hasBlurredBox,
  type Size,
  type StrokeEntry,
} from "../../../editor/model/types";
import { musicCardTrack } from "../../../editor/stage/musicCardClock";
import type { EditorStore } from "../../../editor/store/editorStore";
import {
  selectElements,
  selectHasBackground,
  selectNotifications,
  selectStrokeLayers,
  selectVideoClip,
} from "../../../editor/store/selectors";
import { notificationAt } from "../../../editor/elements/notification/notificationTimeline";
import { createCanvas, get2dContext } from "../../../lib/canvas";
import {
  createElementsRenderer,
  type ElementsRenderer,
  type NotificationViewAt,
} from "./renderElements";

/**
 * Pinta el fondo de un fotograma (la foto, un fotograma del video, o blanco)
 * en `ctx`, cubriendo todo el canvas, que mide `size`.
 */
export type DrawBackground = (
  ctx: CanvasRenderingContext2D,
  size: Size
) => void;

/**
 * Pinta de fondo una imagen que no cambia mientras se compone (la foto, o el
 * fotograma actual del video) o, sin ella, blanco.
 */
export const drawStillBackground =
  (image: CanvasImageSource | null): DrawBackground =>
  (ctx, { width, height }) => {
    if (image) {
      ctx.drawImage(image, 0, 0, width, height);
    } else {
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, width, height);
    }
  };

export interface DocumentCompositor {
  /**
   * Compone el documento sobre el fondo que pinta `drawBackground`, con los
   * GIFs y las manchas animadas en su fotograma del segundo `seconds`. Devuelve SIEMPRE el mismo
   * canvas: la siguiente llamada lo vuelve a pintar.
   */
  render: (
    drawBackground: DrawBackground,
    seconds: number
  ) => Promise<HTMLCanvasElement>;
  /**
   * Suelta lo que guarda entre fotogramas (la escena de los GIFs y la copia
   * de la foto que filtra un filtro).
   */
  dispose: () => void;
}

/**
 * Pinta unos trazos en una capa aparte (el borrador solo debe quitar pintura,
 * no la foto del fondo), de nuevo desde sus vectores y a la resolución de
 * salida: antes se estiraba el canvas reducido y salían borrosos.
 */
const paintStrokeLayer = (
  strokes: readonly StrokeEntry[],
  output: Size,
  docSize: Size,
  scratch: HTMLCanvasElement,
  paint: typeof paintBlurMask = paintStroke
) => {
  const layer = createCanvas(output);
  const ctx = get2dContext(layer);
  ctx.scale(output.width / docSize.width, output.height / docSize.height);
  for (const stroke of strokes) paint(ctx, stroke, scratch);
  return layer;
};

/**
 * Pinta la capa de los elementos cubriendo todo el canvas. Konva redondea su
 * tamaño a píxeles enteros: se estira al de salida para que encaje justo.
 */
const drawLayer = (
  ctx: CanvasRenderingContext2D,
  layer: HTMLCanvasElement,
  output: Size
) => {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer, 0, 0, output.width, output.height);
  ctx.restore();
};

/**
 * Prepara la composición del documento a la resolución `output`, en el mismo
 * orden que las capas del lienzo:
 * 1. el fondo y encima la capa de color o degradado;
 * 2. ese fondo desenfocado, donde pasó el pincel de desenfoque;
 * 3. el resaltador, MULTIPLICADO con el fondo;
 * 4. la pintura (el resto de trazos) y los elementos (textos, imágenes,
 *    la tarjeta de la canción y las notificaciones), con Konva.
 *
 * Lo que no depende del fondo (el degradado, la máscara del desenfoque,
 * el resaltador, la pintura y los elementos) se pinta UNA vez, aquí. `render`
 * solo repite lo que cambia con el fondo, así que sirve igual para una imagen
 * (una llamada) que para cada fotograma de un video. Con GIFs, filtros o
 * animaciones de texto o notificaciones, los elementos cambian con el tiempo:
 * se vuelven a pintar en cada `render`. También con «Fondo desenfocado» en
 * algún texto, que desenfoca lo que ya hay compuesto debajo. Lo mismo la capa
 * de color, si es un degradado de manchas animado.
 */
export const createDocumentCompositor = async (
  state: EditorStore,
  output: Size,
  /**
   * El segundo del trozo que muestra la tarjeta de la canción en cada
   * `render(seconds)`. Por omisión, el de un video (`musicCardTrack`).
   */
  musicCardSecondsAt?: (seconds: number) => number,
  /**
   * La notificación que se ve en cada `render(seconds)`. Por omisión, la de
   * un video: la que sale en ese segundo.
   */
  notificationViewAt?: NotificationViewAt,
  /**
   * Los textos salen enteros, y sus filtros, quietos: es para una imagen. En la
   * de cualquier momento, uno que se deshace o que parpadea podría no leerse.
   */
  areTextsStill = false
): Promise<DocumentCompositor> => {
  const { backdrop, canvasSize } = state;
  const strokes = selectStrokeLayers(state);
  const elements = selectElements(state);

  const canvas = createCanvas(output);
  const ctx = get2dContext(canvas);
  // Búfer de cada trazo, a la resolución de salida (opacidad y modo de fusión).
  const scratch = createCanvas(output);

  // Un color liso no necesita su propia capa: en cada `render` se pinta
  // directamente sobre el fondo (ver `drawFill`).
  const isPlainColor = backdrop.fill?.kind === "color";
  const fill = backdrop.fill && !isPlainColor ? createCanvas(output) : null;
  const isFillChanging = isFillAnimated(backdrop.fill);
  // Un filtro filtra la foto original, escalada una sola vez a la salida.
  const filterPhoto =
    backdrop.fill?.kind === "filter" && state.photo.source
      ? copyPhotoForFilter(state.photo.source, output)
      : null;
  const paintFillAt = (seconds: number) => {
    if (!fill || !backdrop.fill) return;
    paintFill(
      get2dContext(fill),
      backdrop.fill,
      output,
      seconds,
      filterPhoto,
      "export"
    );
  };
  // Un degradado de manchas animado se pinta en cada `render`.
  if (!isFillChanging) paintFillAt(0);
  // El modo de fusión solo tiene sentido sobre una foto o un video.
  const fillBlend = selectHasBackground(state) ? backdrop.blend : "source-over";
  /** Pone la capa de color, degradado o filtro encima del fondo. */
  const drawFill = () => {
    if (!backdrop.fill) return;
    ctx.save();
    ctx.globalAlpha = backdrop.opacity;
    ctx.globalCompositeOperation = fillBlend;
    if (fill) ctx.drawImage(fill, 0, 0);
    else paintFill(ctx, backdrop.fill, output, 0, null);
    ctx.restore();
  };

  // Como en el lienzo (backgroundBlur.ts): la máscara de los trazos de
  // desenfoque, que en cada `render` se rellena con el fondo desenfocado.
  const blurMask = strokes.blur.length
    ? paintStrokeLayer(strokes.blur, output, canvasSize, scratch, paintBlurMask)
    : null;
  const highlight = strokes.highlight.length
    ? paintStrokeLayer(strokes.highlight, output, canvasSize, scratch)
    : null;

  // Lo que desenfocan los textos: lo compuesto hasta que se pintan los
  // elementos.
  const blurBackdrop = createBlurBackdrop(canvasSize, (target) => {
    // La foto original puede tener muchos más píxeles que el documento.
    if (output.width > canvasSize.width) {
      target.imageSmoothingQuality = "medium";
    }
    target.drawImage(canvas, 0, 0, canvasSize.width, canvasSize.height);
  });

  // Pintura y elementos en una sola capa: van seguidos y siempre encima. Si
  // los elementos cambian (GIFs) o dependen de lo de debajo (el desenfoque de
  // una caja), van aparte y se pintan en cada `render`.
  let overlay = strokes.paint.length
    ? paintStrokeLayer(strokes.paint, output, canvasSize, scratch)
    : null;
  let liveElements: ElementsRenderer | null = null;
  if (elements.length) {
    const track = state.audio
      ? musicCardTrack(state.audio, selectVideoClip(state))
      : null;
    const renderer = await createElementsRenderer(
      elements,
      canvasSize,
      output,
      track && { ...track, secondsAt: musicCardSecondsAt ?? track.secondsAt },
      notificationViewAt ??
        ((seconds) => notificationAt(selectNotifications(state), seconds)),
      blurBackdrop,
      areTextsStill
    );
    if (renderer.isAnimated || hasBlurredBox(elements)) {
      liveElements = renderer;
    } else {
      overlay ??= createCanvas(output);
      await renderer.seekTo(0);
      drawLayer(get2dContext(overlay), renderer.draw(), output);
      renderer.dispose();
    }
  }

  // Copia desenfocada del fondo: se reutiliza de un fotograma al siguiente.
  let blurred: HTMLCanvasElement | null = null;

  const render = async (drawBackground: DrawBackground, seconds: number) => {
    // Antes de tocar el canvas: mientras se espera a los GIFs, sigue entero.
    await liveElements?.seekTo(seconds);

    ctx.save();
    drawBackground(ctx, output);
    ctx.restore();

    if (fill && isFillChanging) {
      // Sin el fotograma anterior: el color base puede ser transparente.
      get2dContext(fill).clearRect(0, 0, output.width, output.height);
      paintFillAt(seconds);
    }
    drawFill();

    if (blurMask) {
      blurred = blurLayers([{ image: canvas }], output, { into: blurred });
      // La máscara no se toca (sirve para el fotograma siguiente): se copia
      // al búfer de trazo, que ya está libre, y ahí se rellena.
      const patch = get2dContext(scratch);
      patch.setTransform(1, 0, 0, 1, 0, 0);
      patch.globalAlpha = 1;
      patch.globalCompositeOperation = "source-over";
      patch.clearRect(0, 0, scratch.width, scratch.height);
      patch.drawImage(blurMask, 0, 0);
      revealBlurred(patch, blurred);
      ctx.drawImage(scratch, 0, 0);
    }

    if (highlight) {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.drawImage(highlight, 0, 0);
      ctx.restore();
    }

    if (overlay) ctx.drawImage(overlay, 0, 0);
    if (liveElements) {
      blurBackdrop.invalidate();
      drawLayer(ctx, liveElements.draw(), output);
    }
    return canvas;
  };

  const dispose = () => {
    liveElements?.dispose();
    if (filterPhoto) releaseFilterPhoto(filterPhoto);
  };

  return { render, dispose };
};
