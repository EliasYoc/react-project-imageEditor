// Primero: lottie-web no se carga sin `document`.
import "./workerDocument";
import { createLottiePlayer, type LottiePlayer } from "../lottiePlayer";
import type { StickerReply, StickerRequest } from "./stickerMessages";

/*
 * Un worker que pinta stickers Lottie con lottie-web en `OffscreenCanvas`,
 * fuera del hilo de la página (lo crea stickerWorkerPool.ts). Cada
 * fotograma vuelve a la página como un `ImageBitmap`.
 */

interface OpenSticker {
  canvas: OffscreenCanvas;
  player: LottiePlayer;
  /**
   * Los pedidos del sticker, en orden: cambiar el tamaño de uno con
   * máscaras de capa espera a que lottie-web lo vuelva a preparar.
   */
  queue: Promise<void>;
}

const stickers = new Map<number, OpenSticker>();

const reply = (message: StickerReply, transfer: Transferable[] = []) =>
  self.postMessage(message, { transfer });

const openSticker = async ({
  stickerId,
  data,
  width,
  height,
}: Extract<StickerRequest, { type: "open" }>) => {
  const canvas = new OffscreenCanvas(width, height);
  // Siempre en la GPU, también con máscaras de capa (en la página van en la
  // CPU, mainThreadSticker.ts): en un worker, los stickers con máscaras
  // tardaban de 40 a 93 ms por fotograma en la CPU y de 1 a 4 en la GPU
  // (Chrome de escritorio, a 1024 px).
  const context = canvas.getContext("2d");
  if (!context) throw new Error("El worker no pudo crear un contexto 2D");
  const player = await createLottiePlayer(data, context);
  stickers.set(stickerId, {
    canvas,
    player,
    queue: Promise.resolve(),
  });
};

/** Pinta el fotograma pedido y devuelve una copia. */
const drawSticker = async (
  { canvas, player }: OpenSticker,
  { frame, width, height }: Extract<StickerRequest, { type: "draw" }>
) => {
  if (canvas.width !== width || canvas.height !== height) {
    await player.resize({ width, height });
  }
  player.drawFrame(frame);
  // Una copia, no `transferToImageBitmap`: lottie-web no repinta lo que no
  // cambia entre un fotograma y el siguiente (el sticker de prueba sigue
  // rojo 6 fotogramas), así que el canvas tiene que quedarse con el último,
  // como en la página. Transferirlo lo dejaba vacío, y el siguiente salía
  // transparente.
  return createImageBitmap(canvas);
};

const closeSticker = (stickerId: number) => {
  stickers.get(stickerId)?.player.destroy();
  stickers.delete(stickerId);
};

/** Atiende un pedido y responde; si falla, responde con el error. */
const answer = async (requestId: number, work: () => Promise<StickerReply>) => {
  try {
    const result = await work();
    reply(result, result.type === "drawn" ? [result.bitmap] : []);
  } catch (error) {
    reply({
      type: "failed",
      requestId,
      message: error instanceof Error ? error.message : String(error),
    });
  }
};

/** Pone `work` en la cola del sticker, detrás de sus pedidos anteriores. */
const enqueue = (sticker: OpenSticker, work: () => Promise<void> | void) => {
  sticker.queue = sticker.queue
    .then(work)
    .catch((error: unknown) => console.error(error));
};

const handleRequest = (request: StickerRequest) => {
  if (request.type === "open") {
    void answer(request.requestId, async () => {
      await openSticker(request);
      return { type: "opened", requestId: request.requestId };
    });
    return;
  }
  const sticker = stickers.get(request.stickerId);
  if (request.type === "close") {
    if (sticker) enqueue(sticker, () => closeSticker(request.stickerId));
    return;
  }
  if (!sticker) {
    reply({
      type: "failed",
      requestId: request.requestId,
      message: "El sticker no está abierto",
    });
    return;
  }
  enqueue(sticker, () =>
    answer(request.requestId, async () => ({
      type: "drawn",
      requestId: request.requestId,
      bitmap: await drawSticker(sticker, request),
    }))
  );
};

self.addEventListener("message", (event: MessageEvent<StickerRequest>) =>
  handleRequest(event.data)
);
