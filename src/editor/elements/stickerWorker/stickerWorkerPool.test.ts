import { describe, expect, it } from "vitest";
import type { LottieData } from "../lottieFile";
import type { StickerReply, StickerRequest } from "./stickerMessages";
import { createStickerWorkerPool } from "./stickerWorkerPool";

/** Un worker de mentira: guarda lo que le piden y responde cuando se le dice. */
class FakeWorker extends EventTarget {
  requests: StickerRequest[] = [];
  isTerminated = false;

  postMessage(request: StickerRequest) {
    this.requests.push(request);
  }

  terminate() {
    this.isTerminated = true;
  }

  reply(reply: StickerReply) {
    this.dispatchEvent(new MessageEvent("message", { data: reply }));
  }

  /** El último pedido que espera respuesta (abrir o pintar). */
  lastRequestId() {
    const last = this.requests.findLast((request) => request.type !== "close");
    if (!last) throw new Error("Sin pedidos");
    return last.requestId;
  }
}

const data = { fr: 30, ip: 0, op: 12, w: 64, h: 64, layers: [] } as LottieData;
const size = { width: 64, height: 64 };

/** Un `ImageBitmap` de mentira, para saber qué fotograma llega a quién. */
const fakeBitmap = (name: string) => ({ name }) as unknown as ImageBitmap;

const createPool = (maxWorkers: number) => {
  const workers: FakeWorker[] = [];
  const pool = createStickerWorkerPool(() => {
    const worker = new FakeWorker();
    workers.push(worker);
    return worker as unknown as Worker;
  }, maxWorkers);

  /** Los pedidos de abrir que ya tienen respuesta. */
  const answered = new Set<number>();

  /** Abre un sticker; su worker contesta enseguida que ya está abierto. */
  const openSticker = async () => {
    const opening = pool.open(data, size);
    // El pedido sale en el momento: es el último de su worker, sin respuesta.
    const worker = workers.find((candidate) => {
      const last = candidate.requests.at(-1);
      return last?.type === "open" && !answered.has(last.requestId);
    });
    if (!worker) throw new Error("Ningún worker recibió el pedido");
    const requestId = worker.lastRequestId();
    answered.add(requestId);
    worker.reply({ type: "opened", requestId });
    return { sticker: await opening, worker };
  };

  return { pool, workers, openSticker };
};

describe("createStickerWorkerPool", () => {
  it("abre cada sticker en el worker con menos y no pasa del máximo", async () => {
    const { workers, openSticker } = createPool(2);
    const first = await openSticker();
    const second = await openSticker();
    expect(workers).toHaveLength(2);
    expect(second.worker).not.toBe(first.worker);

    // Sin sitio para otro, cada uno va al que tiene menos.
    const third = await openSticker();
    const fourth = await openSticker();
    expect(workers).toHaveLength(2);
    expect(third.worker).toBe(first.worker);
    expect(fourth.worker).toBe(second.worker);
    third.sticker.close();
    const fifth = await openSticker();
    expect(fifth.worker).toBe(first.worker);
  });

  it("cierra el worker que se queda sin stickers", async () => {
    const { workers, openSticker } = createPool(1);
    const first = await openSticker();
    const second = await openSticker();
    first.sticker.close();
    expect(workers[0].isTerminated).toBe(false);
    expect(workers[0].requests.at(-1)).toMatchObject({ type: "close" });
    second.sticker.close();
    expect(workers[0].isTerminated).toBe(true);

    // El siguiente sticker abre otro worker.
    await openSticker();
    expect(workers).toHaveLength(2);
  });

  it("cada fotograma llega a quien lo pidió, aunque lleguen desordenados", async () => {
    const { openSticker } = createPool(1);
    const red = await openSticker();
    const blue = await openSticker();
    const redFrame = red.sticker.draw(0, size);
    const redRequestId = red.worker.lastRequestId();
    const blueFrame = blue.sticker.draw(3, size);
    const blueRequestId = blue.worker.lastRequestId();

    blue.worker.reply({
      type: "drawn",
      requestId: blueRequestId,
      bitmap: fakeBitmap("azul"),
    });
    red.worker.reply({
      type: "drawn",
      requestId: redRequestId,
      bitmap: fakeBitmap("rojo"),
    });
    expect(await redFrame).toEqual({ name: "rojo" });
    expect(await blueFrame).toEqual({ name: "azul" });
  });

  it("si un worker falla, sus pedidos fallan y los stickers nuevos van a la página", async () => {
    const { workers, pool, openSticker } = createPool(2);
    const { sticker, worker } = await openSticker();
    const frame = sticker.draw(0, size);
    worker.dispatchEvent(new ErrorEvent("error", { message: "sin memoria" }));

    await expect(frame).rejects.toThrow("sin memoria");
    expect(worker.isTerminated).toBe(true);
    await expect(pool.open(data, size)).rejects.toThrow();
    expect(workers).toHaveLength(1);
  });

  it("si el worker no puede abrir el sticker, lo dice", async () => {
    const { workers, pool } = createPool(1);
    const opening = pool.open(data, size);
    workers[0].reply({
      type: "failed",
      requestId: workers[0].lastRequestId(),
      message: "No se pudo",
    });
    await expect(opening).rejects.toThrow("No se pudo");
    // Era su único sticker: el worker se cierra.
    expect(workers[0].isTerminated).toBe(true);
  });
});
