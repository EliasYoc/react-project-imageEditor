import type { LottieData } from "../lottieFile";

/*
 * Los mensajes entre la página (stickerWorkerPool.ts) y un worker de
 * stickers (stickerWorker.ts). Cada pedido lleva un número propio
 * (`requestId`) y su respuesta, el mismo.
 */

export type StickerRequest =
  /** Abre un sticker con un canvas de `width` × `height`. */
  | {
      type: "open";
      requestId: number;
      stickerId: number;
      data: LottieData;
      width: number;
      height: number;
    }
  /** Pinta el fotograma `frame` de lottie-web con ese tamaño de canvas. */
  | {
      type: "draw";
      requestId: number;
      stickerId: number;
      frame: number;
      width: number;
      height: number;
    }
  /** Lo cierra (no tiene respuesta). */
  | { type: "close"; stickerId: number };

export type StickerReply =
  | { type: "opened"; requestId: number }
  | { type: "drawn"; requestId: number; bitmap: ImageBitmap }
  | { type: "failed"; requestId: number; message: string };
