import { clipWindow } from "../../../editor/model/audioClip";
import type { AudioClip } from "../../../editor/model/types";
import { editorStore } from "../../../editor/store/editorStore";
import {
  selectNotifications,
  selectVideo,
} from "../../../editor/store/selectors";
import { createCanvas, get2dContext } from "../../../lib/canvas";
import { fitVideoSize } from "../../../lib/videoSize";
import {
  createDocumentCompositor,
  drawStillBackground,
} from "./documentCompositor";
import { animationVideoSeconds } from "./animationVideoSeconds";
import type { EncodeVideoResult } from "./encodeVideo";
import { estimateVideoBytes } from "./estimateVideoBytes";
import { withExportFile, type ExportVideoResult } from "./videoExportFile";

export interface ExportVideoOptions {
  /** Avance de 0 a 1. */
  onProgress: (progress: number) => void;
  /** Al abortarla, la exportación se cancela. */
  signal: AbortSignal;
}

interface ExportOpenVideoOptions extends ExportVideoOptions {
  /**
   * Fotogramas por segundo del MP4, o null para dejar los del original tal
   * cual (ver `videoOutputFrameRate`).
   */
  frameRate: number | null;
}

interface ExportAnimationOptions extends ExportVideoOptions {
  /** Fotogramas por segundo del MP4. */
  frameRate: number;
}

/**
 * Los fotogramas por segundo de un video (de media), o null si no se pueden
 * leer. Los lee mediabunny, que se descarga aquí si aún no estaba.
 */
export const readVideoFrameRate = async (file: File) => {
  const { readFrameRate } = await import("./encodeVideo");
  return readFrameRate(file);
};

/**
 * Mantiene la pantalla encendida mientras dura `task`: si el teléfono se
 * bloquea a media exportación, el navegador la detiene. Donde no existe esta
 * función, o el sistema la niega (p. ej. con poca batería), se sigue sin ella.
 */
const withScreenAwake = async <T>(task: () => Promise<T>) => {
  const lock = await navigator.wakeLock?.request("screen").catch(() => null);
  try {
    return await task();
  } finally {
    void lock?.release().catch(() => {});
  }
};

/**
 * Exporta el video del documento con todo lo dibujado encima, en MP4.
 *
 * El documento se compone igual que al exportar una imagen
 * (`createDocumentCompositor`): lo fijo (trazos, textos, imágenes, capa de
 * color) se pinta una vez, y en cada fotograma solo se repite lo que depende
 * del fondo y, si hay GIFs, los elementos, con el fotograma de ese momento
 * del video. El tamaño es el del documento, que se fijó al abrir el video.
 *
 * El MP4 se escribe en un archivo del disco si el navegador deja, y si no, en
 * memoria (`withExportFile`). Si no cabe en el disco, no se empieza
 * (`status: "noSpace"`).
 *
 * El codificador (`encodeVideo`, con mediabunny) se descarga aquí, la primera
 * vez que se exporta un video.
 */
export const exportVideo = async ({
  onProgress,
  signal,
  frameRate,
}: ExportOpenVideoOptions): Promise<ExportVideoResult> => {
  const state = editorStore.getState();
  const video = selectVideo(state);
  if (!video) throw new Error("No hay un video abierto");
  // El video del lienzo no se usa para exportar (se lee el archivo), pero no
  // tiene sentido que siga sonando mientras tanto.
  video.element.pause();

  const size = state.canvasSize;
  const [compositor, { encodeVideo }] = await Promise.all([
    createDocumentCompositor(state, size),
    import("./encodeVideo"),
  ]);
  try {
    return await withScreenAwake(() =>
      withExportFile(estimateVideoBytes(size, video.duration), (destination) =>
        encodeVideo({
          file: video.file,
          size,
          frameRate,
          renderFrame: compositor.render,
          onProgress,
          signal,
          destination,
        })
      )
    );
  } finally {
    compositor.dispose();
  }
};

/** El trozo del audio listo para el MP4, con el volumen del documento. */
const renderClip = async (clip: AudioClip) => {
  const { renderAudioWindow } = await import("../../../lib/audio/audioFile");
  return renderAudioWindow(clip.file, clipWindow(clip));
};

/**
 * Exporta un lienzo o una foto con GIFs, stickers, manchas animadas,
 * notificaciones, el clima «Animado» o audio como video: un MP4 con todo moviéndose, que dura lo que el trozo del audio
 * (con su sonido) o, sin audio, hasta que termina la última notificación o
 * `ANIMATION_VIDEO_SECONDS` segundos (ver `animationVideoSeconds`). Mide lo
 * que el documento, reducido a Full HD si es mayor.
 */
export const exportAnimation = async ({
  onProgress,
  signal,
  frameRate,
}: ExportAnimationOptions): Promise<EncodeVideoResult> => {
  const state = editorStore.getState();
  const size = fitVideoSize(state.canvasSize);
  // El fondo no cambia: se escala una vez al tamaño del video (reducir una
  // foto grande en cada fotograma costaría mucho).
  const background = createCanvas(size);
  drawStillBackground(state.photo.source)(get2dContext(background), size);

  const [compositor, { encodeFrames }, audio] = await Promise.all([
    createDocumentCompositor(state, size),
    import("./encodeVideo"),
    state.audio ? renderClip(state.audio) : undefined,
  ]);
  try {
    return await withScreenAwake(() =>
      encodeFrames({
        size,
        duration: animationVideoSeconds(
          state.audio,
          selectNotifications(state)
        ),
        frameRate,
        renderFrame: (seconds) =>
          compositor.render(drawStillBackground(background), seconds),
        onProgress,
        signal,
        audio,
      })
    );
  } finally {
    compositor.dispose();
  }
};
