/*
 * Un `window` y un `document` mínimos para cargar lottie-web en un worker.
 *
 * lottie-web no se carga si no hay `document` (lo mira al empezar), y al
 * cargarse busca animaciones en la página. Para pintar en canvas solo crea
 * canvas auxiliares: aquí son `OffscreenCanvas`. Lo que necesita más DOM
 * (imágenes, textos y máscaras de luminancia) no se pinta en un worker
 * (`canPaintInWorker`).
 *
 * Se importa antes que lottie-web. Al actualizar lottie-web hay que probar
 * que se sigue cargando (lo comprueban los e2e de stickers).
 */

const doNothing = () => {};

/** Un elemento que no está en ninguna página: acepta lo que le hagan. */
const createDetachedElement = () => ({
  style: {},
  setAttribute: doNothing,
  appendChild: doNothing,
});

const workerDocument = {
  // Si no está "complete", lottie-web lo vuelve a mirar cada 100 ms.
  readyState: "complete",
  createElement: (tagName: string) =>
    tagName === "canvas" ? new OffscreenCanvas(1, 1) : createDetachedElement(),
  createElementNS: createDetachedElement,
  getElementsByTagName: () => [],
  getElementsByClassName: () => [],
  querySelectorAll: () => [],
  body: null,
};

Object.assign(self, { window: self, document: workerDocument });
