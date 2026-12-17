import { createCanvas, get2dContext } from "../../lib/canvas";
import type { Size } from "../model/types";
import type { AnimationReader } from "./animatedImage";
import { lottieFrameAt } from "./animationTimeline";
import { hasTrackMattes, type LottieData } from "./lottieFile";
import { createLottiePlayer } from "./lottiePlayer";
import type { CreateStickerPainter } from "./lottieSticker";
import { stickerCanvasSize } from "./stickerResolution";

/*
 * Stickers pintados por lottie-web en la página, en el hilo principal.
 * Normalmente se pintan en workers (lottieSticker.ts); se usa esto cuando
 * no se puede: sin `Worker` u `OffscreenCanvas` (Safari antes de la 16.4),
 * con un sticker que necesita el DOM (`canPaintInWorker`) o si el worker
 * falla al abrirlo. Se descarga solo entonces.
 */

/**
 * Tiempo máximo, por frame de pantalla, para pintar stickers.
 *
 * Cada sticker distinto se pinta aparte. Con 9 distintos en un teléfono
 * lento (medido con la CPU 4 veces más lenta), pintarlos todos de golpe
 * hacía frames de 100 ms: la app se notaba trabada al tocar o arrastrar. Se
 * pintan por turnos: los que no caben en este frame esperan al siguiente.
 * Sus animaciones van entonces más despacio, pero la app sigue fluida.
 */
const FRAME_BUDGET_MS = 8;

/** Los stickers con un fotograma nuevo por pintar, en orden de llegada. */
const waitingToPaint = new Set<() => void>();
let isPaintScheduled = false;

const paintWaiting = () => {
  isPaintScheduled = false;
  const start = performance.now();
  // Al menos uno por frame, aunque tarde más: así todos avanzan.
  for (const paint of waitingToPaint) {
    waitingToPaint.delete(paint);
    paint();
    if (performance.now() - start >= FRAME_BUDGET_MS) break;
  }
  if (waitingToPaint.size > 0) schedulePaint();
};

const schedulePaint = () => {
  if (isPaintScheduled) return;
  isPaintScheduled = true;
  requestAnimationFrame(paintWaiting);
};

/** Pide pintar un sticker en su turno (si ya esperaba, conserva su sitio). */
const requestPaint = (paint: () => void) => {
  waitingToPaint.add(paint);
  schedulePaint();
};

/**
 * lottie-web en un canvas nuevo de la página, de tamaño `size`.
 *
 * Con máscaras de capa, lottie-web copia este canvas entero varias veces
 * por fotograma (a sus canvas auxiliares y de vuelta). Si el canvas va en la
 * GPU, cada copia espera a la GPU: con un sticker de 5 máscaras a 1024 px,
 * los frames de pantalla duraban 92 ms en Chrome de escritorio, y en el
 * móvil se trababa el dibujo. En la CPU (`willReadFrequently`) bajan a
 * 15 ms y se ve igual. Sin máscaras, la GPU va igual de rápida. En un
 * worker es al revés (stickerWorker.ts).
 */
const openPagePlayer = async (data: LottieData, size: Size) => {
  const canvas = createCanvas(size);
  const context = get2dContext(canvas, {
    willReadFrequently: hasTrackMattes(data),
  });
  return { canvas, player: await createLottiePlayer(data, context) };
};

/**
 * Pinta un sticker del lienzo en su turno (`FRAME_BUDGET_MS`): el último
 * fotograma que se quiera ver cuando le toca (los de en medio, no).
 */
export const createMainThreadPainter: CreateStickerPainter = async (
  data,
  target,
  onPainted
) => {
  let { side } = target();
  const { canvas, player } = await openPagePlayer(
    data,
    stickerCanvasSize(data, side)
  );
  /** El fotograma que está pintado en el canvas (null: aún ninguno). */
  let shownFrame: number | null = null;
  let isClosed = false;

  const paintWanted = () => {
    const { frame } = target();
    if (isClosed || frame === null || frame === shownFrame) return;
    shownFrame = frame;
    player.drawFrame(frame);
    onPainted();
  };

  const resize = (newSide: number) => {
    side = newSide;
    // Cambiar el tamaño borra el canvas: se repinta en cuanto se puede, sin
    // esperar turno, para que no se vea vacío (pasa poco: al cambiar de
    // escalón el zoom).
    player.resize(stickerCanvasSize(data, side)).then(
      () => {
        // Puede terminar después de cerrarlo.
        if (!isClosed) onPainted();
      },
      (error: unknown) => console.error(error)
    );
  };

  return {
    canvas,
    update: () => {
      const wanted = target();
      if (wanted.side !== side) resize(wanted.side);
      if (wanted.frame !== null && wanted.frame !== shownFrame) {
        requestPaint(paintWanted);
      }
    },
    close: () => {
      isClosed = true;
      waitingToPaint.delete(paintWanted);
      // lottie-web guarda cada animación en una lista suya: sin destroy(),
      // nunca se liberaría.
      player.destroy();
    },
  };
};

/** Un sticker para exportar, pintado en el momento exacto de cada fotograma. */
export const openMainThreadReader = async (
  data: LottieData,
  size: Size
): Promise<AnimationReader> => {
  const { canvas, player } = await openPagePlayer(data, size);
  return {
    canvas,
    drawFrameAt: async (seconds) =>
      player.drawFrame(lottieFrameAt(data, seconds)),
    // En la página se pinta en el momento: no hay otro hilo que adelante.
    prefetchFrameAt: () => {},
    close: player.destroy,
  };
};
