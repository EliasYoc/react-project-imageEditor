import { clipWindow } from "../../../editor/model/audioClip";
import type { AudioClip, VideoClip } from "../../../editor/model/types";
import { audioInVideo } from "../../../editor/model/videoAudio";
import { isWholeVideo, videoClipEnd } from "../../../editor/model/videoClip";
import { editorStore } from "../../../editor/store/editorStore";
import { selectVideo, selectVideoClip } from "../../../editor/store/selectors";
import type { MixSource } from "../../../lib/audio/audioFile";
import { createCanvas, get2dContext } from "../../../lib/canvas";
import { fitVideoSize } from "../../../lib/videoSize";
import {
  createDocumentCompositor,
  drawStillBackground,
} from "./documentCompositor";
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
  /** Lo que dura, en segundos: con audio, lo que su trozo. */
  duration: number;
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

/** El audio del documento para la mezcla, o null si no se oiría. */
const musicFor = (
  audio: AudioClip | null,
  clip: VideoClip
): MixSource | null => {
  if (!audio || audio.volume === 0) return null;
  const heard = audioInVideo(audio, clip);
  return {
    file: heard.file,
    window: clipWindow(heard),
    at: heard.startsAt - clip.start,
  };
};

/**
 * Exporta el video del documento con todo lo dibujado encima, en MP4.
 *
 * El documento se compone igual que al exportar una imagen
 * (`createDocumentCompositor`): lo fijo (trazos, textos, imágenes, capa de
 * color) se pinta una vez, y en cada fotograma solo se repite lo que depende
 * del fondo y, si hay GIFs, los elementos, con el fotograma de ese momento
 * del video. El tamaño es el del documento, que se fijó al abrir el video. Si
 * está recortado o con otro volumen (`videoClip`), sale así, y si tiene un
 * audio, mezclado con su sonido.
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
  const clip = selectVideoClip(state);
  if (!video || !clip) throw new Error("No hay un video abierto");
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
      withExportFile(estimateVideoBytes(size, clip.length), (destination) =>
        encodeVideo({
          file: video.file,
          size,
          frameRate,
          trim: isWholeVideo(clip, video.duration)
            ? null
            : { start: clip.start, end: videoClipEnd(clip) },
          volume: clip.volume,
          music: musicFor(state.audio, clip),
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
 * notificaciones, el clima «Animado» o audio como video: un MP4 de
 * `duration` segundos con todo moviéndose y, si hay audio, su sonido. Mide lo
 * que el documento, reducido a Full HD si es mayor.
 */
export const exportAnimation = async ({
  onProgress,
  signal,
  frameRate,
  duration,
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
        duration,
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
