import type { Photo, Size, VideoSource } from "../../../editor/model/types";
import { releaseVideo } from "../../../editor/store/videoLifecycle";
import { fitVideoSize } from "../../../lib/videoSize";
import { readMaxVideoMinutes } from "./maxVideoMinutes";
import { baseName } from "./openImageFile";

/** Margen: un video "de 2 minutos" suele durar unas décimas más. */
const DURATION_MARGIN_SECONDS = 1;

/** Cuánto se espera a los datos del video antes de darlo por ilegible. */
const METADATA_TIMEOUT = 15_000;
/** Cuánto se espera al primer fotograma antes de forzarlo. */
const FIRST_FRAME_TIMEOUT = 4_000;

/** `readyState` a partir del cual hay un fotograma que pintar. */
const HAVE_CURRENT_DATA = 2;

/** Los avisos para el usuario. */
const MESSAGES = {
  unreadable: "No se pudo abrir el video",
  tooLong: (maxMinutes: number) => `El video dura más de ${maxMinutes} minutos`,
  unsupported: "Este navegador no puede exportar video",
};

/** No se pudo abrir el video; `message` es el aviso para el usuario. */
export class VideoOpenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VideoOpenError";
  }
}

/** El archivo es un video. */
export const isVideoFile = (file: File | null | undefined): file is File =>
  !!file && file.type.startsWith("video/");

/**
 * Espera un evento del video: `true` si llega, `false` si pasa el tiempo.
 * Falla si el video da error (formato o códec que el navegador no abre).
 */
const waitForEvent = (video: HTMLVideoElement, type: string, timeout: number) =>
  new Promise<boolean>((resolve, reject) => {
    const finish = (settle: () => void) => {
      video.removeEventListener(type, onEvent);
      video.removeEventListener("error", onError);
      clearTimeout(timer);
      settle();
    };
    const onEvent = () => finish(() => resolve(true));
    const onError = () =>
      finish(() => reject(new VideoOpenError(MESSAGES.unreadable)));
    const timer = setTimeout(() => finish(() => resolve(false)), timeout);
    video.addEventListener(type, onEvent);
    video.addEventListener("error", onError);
  });

/** Deja el video con su primer fotograma decodificado, listo para pintarlo. */
const ensureFirstFrame = async (video: HTMLVideoElement) => {
  const hasFrame = () => video.readyState >= HAVE_CURRENT_DATA;
  if (hasFrame()) return;
  if (await waitForEvent(video, "loadeddata", FIRST_FRAME_TIMEOUT)) return;
  // Algunos móviles no decodifican nada hasta que el video se reproduce: se
  // arranca (en silencio, que no necesita un toque del usuario) y se para.
  await video.play().catch(() => {});
  video.pause();
  // Volver al principio deja el video un momento sin fotograma. Se espera a
  // `seeked`, no a `loadeddata`: este solo llega una vez, y pudo llegar ya
  // durante el `play()`.
  const isRewound = waitForEvent(video, "seeked", FIRST_FRAME_TIMEOUT);
  video.currentTime = 0;
  if (!(await isRewound) && !hasFrame()) {
    throw new VideoOpenError(MESSAGES.unreadable);
  }
};

/**
 * Lee un archivo de video y lo prepara como fondo del documento.
 *
 * El `<video>` lee el archivo por partes desde una URL de objeto (no se carga
 * entero en memoria) y queda en pausa en su primer fotograma. El documento
 * mide lo que el video, hasta Full HD: ese es también el tamaño al exportar.
 *
 * Falla con un `VideoOpenError` (con el aviso para el usuario) si el navegador
 * no puede abrirlo o exportarlo, o si dura más de lo que admite este equipo
 * (`readMaxVideoMinutes`).
 */
export const openVideoFile = async (
  file: File
): Promise<Photo & { size: Size }> => {
  // Sin WebCodecs no se podría exportar: mejor avisar ahora que tras editar.
  if (typeof VideoEncoder === "undefined") {
    throw new VideoOpenError(MESSAGES.unsupported);
  }

  const element = document.createElement("video");
  const url = URL.createObjectURL(file);
  const video: VideoSource = { element, file, url, duration: 0 };
  try {
    // En iOS, sin esto el video se abre en su reproductor a pantalla completa.
    element.playsInline = true;
    element.preload = "auto";
    element.muted = true;
    element.src = url;
    if (
      element.readyState < 1 &&
      !(await waitForEvent(element, "loadedmetadata", METADATA_TIMEOUT))
    ) {
      throw new VideoOpenError(MESSAGES.unreadable);
    }

    // Un archivo con sonido que sí se entiende y una imagen que no, se abre
    // "solo con sonido": sin ancho. Las grabaciones sin cerrar no dan duración.
    const { videoWidth, videoHeight, duration } = element;
    const hasDuration = Number.isFinite(duration) && duration > 0;
    if (!videoWidth || !videoHeight || !hasDuration) {
      throw new VideoOpenError(MESSAGES.unreadable);
    }
    const maxMinutes = await readMaxVideoMinutes();
    if (duration > maxMinutes * 60 + DURATION_MARGIN_SECONDS) {
      throw new VideoOpenError(MESSAGES.tooLong(maxMinutes));
    }

    await ensureFirstFrame(element);
    element.muted = false;

    return {
      source: null,
      preview: null,
      mimeType: null,
      fileName: baseName(file.name),
      file: null,
      video: { ...video, duration },
      // El documento mide lo que el video, que es también el tamaño al exportar.
      size: fitVideoSize({ width: videoWidth, height: videoHeight }),
    };
  } catch (error) {
    releaseVideo(video);
    throw error instanceof VideoOpenError
      ? error
      : new VideoOpenError(MESSAGES.unreadable);
  }
};
