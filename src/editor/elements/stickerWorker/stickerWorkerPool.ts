import type { Size } from "../../model/types";
import type { LottieData } from "../lottieFile";
import type { StickerReply, StickerRequest } from "./stickerMessages";

/*
 * Los workers que pintan stickers (stickerWorker.ts), varios a la vez, cada
 * uno en un núcleo. Se crean con el primer sticker y cada uno se cierra
 * cuando ya no le queda ninguno.
 */

/** Un sticker abierto en un worker. */
export interface WorkerSticker {
  /**
   * Pinta el fotograma `frame` de lottie-web (`lottieFrameAt`) en un canvas
   * de tamaño `size`.
   */
  draw: (frame: number, size: Size) => Promise<ImageBitmap>;
  /** Lo cierra en su worker. */
  close: () => void;
}

interface WaitingRequest {
  resolve: (reply: StickerReply) => void;
  reject: (error: Error) => void;
}

interface PooledWorker {
  worker: Worker;
  /** Los stickers abiertos en él. */
  stickerCount: number;
  /** Los pedidos que esperan respuesta, por su número. */
  waiting: Map<number, WaitingRequest>;
}

/** Un pedido que espera respuesta, sin su número (lo pone el pool). */
type RequestWithoutId =
  | Omit<Extract<StickerRequest, { type: "open" }>, "requestId">
  | Omit<Extract<StickerRequest, { type: "draw" }>, "requestId">;

/**
 * Reparte los stickers entre `maxWorkers` workers como mucho, creados con
 * `startWorker`: cada sticker nuevo va al worker que tenga menos.
 */
export const createStickerWorkerPool = (
  startWorker: () => Worker,
  maxWorkers: number
) => {
  const workers: PooledWorker[] = [];
  let lastId = 0;
  /** Algún worker no cargó o se rompió: ya no se abren stickers en workers. */
  let hasFailed = false;

  /** Cierra el worker; lo que esperaba respuesta falla con `error`. */
  const stopWorker = (pooled: PooledWorker, error: Error) => {
    pooled.worker.terminate();
    workers.splice(workers.indexOf(pooled), 1);
    for (const { reject } of pooled.waiting.values()) reject(error);
    pooled.waiting.clear();
  };

  const receiveReply = (pooled: PooledWorker, reply: StickerReply) => {
    const waiting = pooled.waiting.get(reply.requestId);
    pooled.waiting.delete(reply.requestId);
    if (reply.type === "failed") waiting?.reject(new Error(reply.message));
    else waiting?.resolve(reply);
  };

  const addWorker = () => {
    const pooled: PooledWorker = {
      worker: startWorker(),
      stickerCount: 0,
      waiting: new Map(),
    };
    pooled.worker.addEventListener(
      "message",
      (event: MessageEvent<StickerReply>) => receiveReply(pooled, event.data)
    );
    // No cargó o se rompió: sus stickers se quedan en el último fotograma, y
    // los que se abran después se pintan en la página.
    pooled.worker.addEventListener("error", (event) => {
      hasFailed = true;
      const detail = event.message ? `: ${event.message}` : "";
      stopWorker(pooled, new Error(`El worker de stickers falló${detail}`));
    });
    workers.push(pooled);
    return pooled;
  };

  /** El worker con menos stickers o, si todos tienen y caben más, uno nuevo. */
  const pickWorker = () => {
    let leastBusy: PooledWorker | null = null;
    for (const pooled of workers) {
      if (!leastBusy || pooled.stickerCount < leastBusy.stickerCount) {
        leastBusy = pooled;
      }
    }
    const isIdle = leastBusy?.stickerCount === 0;
    if (leastBusy && (isIdle || workers.length >= maxWorkers)) return leastBusy;
    return addWorker();
  };

  const send = (pooled: PooledWorker, request: RequestWithoutId) =>
    new Promise<StickerReply>((resolve, reject) => {
      const requestId = ++lastId;
      pooled.waiting.set(requestId, { resolve, reject });
      pooled.worker.postMessage({ ...request, requestId });
    });

  /**
   * Abre un sticker en un worker, con un canvas de tamaño `size`. Falla si el
   * worker no puede abrirlo.
   */
  const open = async (data: LottieData, size: Size): Promise<WorkerSticker> => {
    if (hasFailed) throw new Error("Los workers de stickers no funcionan");
    const pooled = pickWorker();
    pooled.stickerCount += 1;
    const stickerId = ++lastId;
    let isClosed = false;

    const close = () => {
      if (isClosed) return;
      isClosed = true;
      pooled.stickerCount -= 1;
      // Si el worker se rompió, ya no está.
      if (!workers.includes(pooled)) return;
      if (pooled.stickerCount > 0) {
        pooled.worker.postMessage({ type: "close", stickerId });
      } else {
        stopWorker(pooled, new Error("El sticker se cerró"));
      }
    };

    try {
      await send(pooled, { type: "open", stickerId, data, ...size });
    } catch (error) {
      close();
      throw error;
    }
    return {
      draw: async (frame, { width, height }) => {
        const reply = await send(pooled, {
          type: "draw",
          stickerId,
          frame,
          width,
          height,
        });
        if (reply.type !== "drawn") {
          throw new Error("El worker no devolvió el fotograma");
        }
        return reply.bitmap;
      },
      close,
    };
  };

  return { open };
};

/**
 * Cuántos workers: uno por núcleo, sin contar el de la página, y como mucho
 * 4. Con 8 stickers en un ordenador de 12 núcleos, 4 workers pintaban el
 * doble de rápido que 1, y 8 apenas más que 4 (manda el sticker más
 * pesado); cada worker ocupa además unos 5–10 MB.
 */
const MAX_WORKERS = Math.max(
  1,
  Math.min(4, (navigator.hardwareConcurrency || 2) - 1)
);

const pool = createStickerWorkerPool(
  () =>
    new Worker(new URL("./stickerWorker.ts", import.meta.url), {
      type: "module",
    }),
  MAX_WORKERS
);

/**
 * El navegador puede pintar stickers en workers. Safari puede desde la
 * 16.4; antes no tenía `OffscreenCanvas`.
 */
export const canUseStickerWorkers = () =>
  typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined";

export const openWorkerSticker = pool.open;
