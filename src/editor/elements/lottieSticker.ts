import { createCanvas, get2dContext } from "../../lib/canvas";
import type { Size } from "../model/types";
import type { AnimatedImage, AnimationReader } from "./animatedImage";
import { lottieFrameAt, wholeStepsIn } from "./animationTimeline";
import {
  canPaintInWorker,
  readLottieFile,
  type LottieData,
} from "./lottieFile";
import { stickerCanvasSize, stickerResolution } from "./stickerResolution";
import {
  canUseStickerWorkers,
  openWorkerSticker,
} from "./stickerWorker/stickerWorkerPool";

/*
 * Stickers Lottie (.json, o .tgs de Telegram), pintados con lottie-web
 * (lottiePlayer.ts).
 *
 * Se pintan en workers (stickerWorker/), varios a la vez y fuera del hilo de
 * la página: un sticker pesado no frena la app, y al exportar se pintan en
 * paralelo. Si no se puede, se pintan en la página (mainThreadSticker.ts).
 * Este módulo se descarga con el primer sticker.
 */

/**
 * En pantalla, como mucho 30 fotogramas por segundo: un sticker de 60 fps
 * cuesta así la mitad, y con muchos se nota. Al exportar se usa el tiempo
 * exacto de cada fotograma.
 */
const SCREEN_FRAME_RATE = 30;

/**
 * Los datos de cada sticker, leídos una vez por `src`. Ya se comprobaron al
 * insertarlo; si ahora fallan, el archivo cambió y el error se ve.
 */
const dataBySrc = new Map<string, Promise<LottieData>>();

const loadLottieData = (src: string) => {
  const cached = dataBySrc.get(src);
  if (cached) return cached;
  const data = fetch(src)
    .then((response) => response.blob())
    .then(readLottieFile)
    .then((result) => {
      if (!result.isValid) throw new Error(result.message);
      return result.data;
    });
  // Un fallo no se guarda: la próxima vez se vuelve a intentar.
  data.catch(() => dataBySrc.delete(src));
  dataBySrc.set(src, data);
  return data;
};

/** Lo que el lienzo quiere ver de un sticker. */
export interface StickerTarget {
  /** El fotograma de lottie-web (`lottieFrameAt`); null: aún ninguno. */
  frame: number | null;
  /** El lado mayor de su canvas (`stickerResolution`). */
  side: number;
}

/** Quien pinta un sticker del lienzo: un worker o la página. */
export interface StickerPainter {
  /** Lo que pinta Konva: el último fotograma pintado. */
  readonly canvas: HTMLCanvasElement;
  /** Cambió lo que se quiere ver: lo pinta en cuanto puede. */
  update: () => void;
  close: () => void;
}

/**
 * Crea el pintor de un sticker. Al pintar mira `target()`, y cada vez que
 * su canvas cambia llama a `onPainted`.
 */
export type CreateStickerPainter = (
  data: LottieData,
  target: () => StickerTarget,
  onPainted: () => void
) => Promise<StickerPainter>;

/** Pone en `canvas` el fotograma de `bitmap`, con su tamaño, y lo suelta. */
const showBitmap = (canvas: HTMLCanvasElement, bitmap: ImageBitmap) => {
  const context = get2dContext(canvas);
  if (canvas.width === bitmap.width && canvas.height === bitmap.height) {
    context.clearRect(0, 0, canvas.width, canvas.height);
  } else {
    // Cambiar el tamaño ya deja el canvas vacío.
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
  }
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
};

/**
 * Pinta un sticker del lienzo en un worker. Pide un fotograma a la vez: si
 * mientras tanto se quieren ver otros, después pide solo el último, como
 * con los GIFs.
 */
const createWorkerPainter: CreateStickerPainter = async (
  data,
  target,
  onPainted
) => {
  const firstSize = stickerCanvasSize(data, target().side);
  const sticker = await openWorkerSticker(data, firstSize);
  const canvas = createCanvas(firstSize);
  let shown: StickerTarget = { frame: null, side: 0 };
  let isPainting = false;
  let hasFailed = false;
  let isClosed = false;

  const paintLatest = async () => {
    isPainting = true;
    try {
      for (;;) {
        const wanted = target();
        const isShown =
          wanted.frame === shown.frame && wanted.side === shown.side;
        if (isClosed || wanted.frame === null || isShown) return;
        const bitmap = await sticker.draw(
          wanted.frame,
          stickerCanvasSize(data, wanted.side)
        );
        if (isClosed) {
          bitmap.close();
          return;
        }
        shown = wanted;
        showBitmap(canvas, bitmap);
        onPainted();
      }
    } catch (error) {
      // Cerrarlo corta el fotograma a medias: no es un error.
      if (isClosed) return;
      // Se queda en el último fotograma que pudo pintar, sin repetir el
      // error en cada frame de la pantalla.
      hasFailed = true;
      console.error(error);
    } finally {
      isPainting = false;
    }
  };

  return {
    canvas,
    update: () => {
      if (!isPainting && !hasFailed && !isClosed) void paintLatest();
    },
    close: () => {
      isClosed = true;
      sticker.close();
    },
  };
};

/**
 * Abre el sticker con `openInWorker` si se puede pintar en un worker y, si
 * no (o si el worker no puede abrirlo), con `openInPage`, que se descarga
 * solo entonces.
 */
const openWhereItCanPaint = async <T>(
  data: LottieData,
  openInWorker: () => Promise<T>,
  openInPage: (page: typeof import("./mainThreadSticker")) => Promise<T>
) => {
  if (canUseStickerWorkers() && canPaintInWorker(data)) {
    try {
      return await openInWorker();
    } catch (error) {
      console.error(error);
    }
  }
  return openInPage(await import("./mainThreadSticker"));
};

/**
 * Un sticker del lienzo, compartido por todos los elementos con el mismo
 * archivo: se pinta una vez por fotograma de pantalla, aunque haya 30
 * copias, y a la mayor resolución con que se vea alguna de ellas.
 */
export const openLottieSticker = async (
  src: string
): Promise<AnimatedImage> => {
  const data = await loadLottieData(src);
  const listeners = new Set<() => void>();
  /** La resolución que pide cada elemento que lo muestra. */
  const requested = new Map<symbol, number>();
  // Pequeño hasta que algún elemento diga cómo se ve (lo hace enseguida).
  const target: StickerTarget = { frame: null, side: stickerResolution(0) };
  const readTarget = () => ({ ...target });
  const notifyListeners = () => {
    for (const listener of listeners) listener();
  };
  const painter = await openWhereItCanPaint(
    data,
    () => createWorkerPainter(data, readTarget, notifyListeners),
    (page) => page.createMainThreadPainter(data, readTarget, notifyListeners)
  );
  let isClosed = false;

  const updateResolution = () => {
    // Sin pedidos (todos los elementos se quitaron) se queda como está.
    if (isClosed || requested.size === 0) return;
    const side = Math.max(...requested.values());
    if (side === target.side) return;
    target.side = side;
    painter.update();
  };

  return {
    canvas: painter.canvas,
    showFrameAt: (seconds) => {
      if (isClosed) return;
      const step = wholeStepsIn(seconds, SCREEN_FRAME_RATE);
      const frame = lottieFrameAt(data, step / SCREEN_FRAME_RATE);
      if (frame === target.frame) return;
      target.frame = frame;
      painter.update();
    },
    onFrame: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    showAtSize: (pixels) => {
      const key = Symbol("elemento");
      requested.set(key, stickerResolution(pixels));
      updateResolution();
      return () => {
        requested.delete(key);
        updateResolution();
      };
    },
    close: () => {
      isClosed = true;
      listeners.clear();
      requested.clear();
      painter.close();
      dataBySrc.delete(src);
    },
  };
};

/**
 * Un sticker para exportar, pintado en un worker. Mientras la página compone
 * y codifica un fotograma, el worker ya puede ir pintando el siguiente
 * (`prefetchFrameAt`).
 */
const openWorkerReader = async (
  data: LottieData,
  size: Size
): Promise<AnimationReader> => {
  const sticker = await openWorkerSticker(data, size);
  const canvas = createCanvas(size);
  /** El fotograma de lottie-web pedido por adelantado. */
  let prefetched: { frame: number; bitmap: Promise<ImageBitmap> } | null = null;

  /** Suelta el fotograma pedido por adelantado: ya no hace falta. */
  const dropPrefetched = () => {
    prefetched?.bitmap.then(
      (bitmap) => bitmap.close(),
      () => {}
    );
    prefetched = null;
  };

  /** El fotograma `frame`: el pedido por adelantado o uno que se pide ya. */
  const takeBitmap = (frame: number) => {
    if (prefetched?.frame === frame) {
      const { bitmap } = prefetched;
      prefetched = null;
      return bitmap;
    }
    dropPrefetched();
    return sticker.draw(frame, size);
  };

  return {
    canvas,
    drawFrameAt: async (seconds) => {
      const bitmap = await takeBitmap(lottieFrameAt(data, seconds));
      showBitmap(canvas, bitmap);
    },
    prefetchFrameAt: (seconds) => {
      const frame = lottieFrameAt(data, seconds);
      if (prefetched?.frame === frame) return;
      dropPrefetched();
      const bitmap = sticker.draw(frame, size);
      // Si falla, el error llega con el `drawFrameAt` que lo espere; si no
      // lo espera nadie, no es un error.
      bitmap.catch(() => {});
      prefetched = { frame, bitmap };
    },
    close: () => {
      dropPrefetched();
      sticker.close();
    },
  };
};

/**
 * Un sticker para exportar, aparte del del lienzo: con su propio canvas de
 * lado mayor `side` (el tamaño con que sale en el archivo; al ser vectorial,
 * sale nítido) y pintado en el momento exacto de cada fotograma, sin turnos.
 */
export const openLottieReader = async (
  src: string,
  side: number
): Promise<AnimationReader> => {
  const data = await loadLottieData(src);
  const size = stickerCanvasSize(data, Math.max(1, Math.round(side)));
  return openWhereItCanPaint(
    data,
    () => openWorkerReader(data, size),
    (page) => page.openMainThreadReader(data, size)
  );
};
