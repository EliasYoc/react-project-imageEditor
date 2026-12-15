import type { AnimationConfigWithData } from "lottie-web";
import lottie from "lottie-web/build/player/lottie_light_canvas";
import type { Size } from "../model/types";
import { hasTrackMattes, type LottieData } from "./lottieFile";

/*
 * Un sticker Lottie pintado por lottie-web en un canvas: el de la página o
 * un `OffscreenCanvas` en un worker (stickerWorker/stickerWorker.ts).
 *
 * Se usa su versión "light" para canvas: no ejecuta las expresiones de After
 * Effects (lo hace con `eval`), así que un archivo malicioso no puede
 * ejecutar código. Este módulo, y con él lottie-web (unos 55 kB), se
 * descarga con el primer sticker, en el worker o, si no se puede usar, en la
 * página.
 */

/** El contexto 2D de un canvas de la página o de un worker. */
type LottieContext =
  CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/**
 * Prepara la animación de lottie-web, que pinta en `context` con el tamaño
 * que tenga su canvas. Devuelve también cuándo está lista: las imágenes
 * incrustadas y las fuentes cargan aparte (sin ellas, ya lo está). Hasta
 * entonces, pedirle un fotograma no pinta nada.
 */
const startLottieAnimation = (data: LottieData, context: LottieContext) => {
  // Sin `container`, el renderizador de canvas pinta en
  // `rendererSettings.context`. Los tipos de lottie-web piden siempre un
  // contenedor, aunque su código no lo usa en este caso.
  const config = {
    renderer: "canvas",
    loop: false,
    autoplay: false,
    // Cada reproductor con su copia: lottie-web modifica los datos que lee.
    animationData: structuredClone(data),
    rendererSettings: {
      context,
      clearCanvas: true,
      // El canvas ya mide lo que se quiere: sin multiplicar por la pantalla.
      dpr: 1,
    },
  } as unknown as AnimationConfigWithData<"canvas">;
  const animation = lottie.loadAnimation(config);
  const ready = animation.isLoaded
    ? Promise.resolve()
    : new Promise<void>((resolve, reject) => {
        animation.addEventListener("DOMLoaded", () => resolve());
        animation.addEventListener("data_failed", () =>
          reject(new Error("lottie-web no pudo preparar el sticker"))
        );
      });
  return { animation, ready };
};

export interface LottiePlayer {
  /**
   * Pinta el fotograma `frame` de lottie-web (`lottieFrameAt`), en el
   * momento. Lo que no cambió desde el último que pintó no lo repinta: lo
   * deja como está en el canvas.
   */
  drawFrame: (frame: number) => void;
  /**
   * Cambia el tamaño del canvas y repinta en él el último fotograma.
   * Devuelve cuándo se puede volver a pintar.
   */
  resize: (size: Size) => Promise<void>;
  destroy: () => void;
}

/**
 * lottie-web pinta el sticker en el canvas de `context`, con el tamaño que
 * ya tenga. Espera a que esté listo: las imágenes incrustadas cargan aparte.
 * Al terminar, el canvas tiene su primer fotograma.
 */
export const createLottiePlayer = async (
  data: LottieData,
  context: LottieContext
): Promise<LottiePlayer> => {
  const { canvas } = context;
  const hasMattes = hasTrackMattes(data);
  let { animation, ready } = startLottieAnimation(data, context);
  await ready;

  return {
    drawFrame: (frame) => animation.goToAndStop(frame, true),
    resize: ({ width, height }) => {
      if (!hasMattes) {
        animation.resize(width, height);
        return Promise.resolve();
      }
      // lottie-web crea los canvas auxiliares de cada máscara con el tamaño
      // del canvas, y al cambiarlo no los cambia: con un canvas mayor, cada
      // máscara borraba casi todo lo pintado debajo y el sticker se veía
      // transparente. Se vuelve a preparar la animación con el tamaño nuevo.
      const frame = animation.currentFrame;
      animation.destroy();
      canvas.width = width;
      canvas.height = height;
      ({ animation, ready } = startLottieAnimation(data, context));
      return ready.then(() => animation.goToAndStop(frame, true));
    },
    destroy: () => animation.destroy(),
  };
};
