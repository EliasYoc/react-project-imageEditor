import type {
  AudioClip,
  Backdrop,
  BrushState,
  EditorMode,
  LogEntry,
  Size,
  SourceFileElement,
  VideoClip,
} from "../../../editor/model/types";
/**
 * El formato en que se guarda un dibujo. Hay dibujos guardados con versiones
 * anteriores de la app: al añadir algo al documento, los que no lo tienen
 * deben abrirse igual (con un valor por defecto en `restoreDrawing`). Se sube
 * solo si una versión anterior de la app no podría abrir lo que se guarda:
 * así, en vez de abrirlo mal, no lo abre.
 *
 * - 2: las fotos con marco. La versión anterior no sabe que llevan un archivo
 *   y lo borraría.
 * - 3: el audio de un video, en el historial del video. La versión anterior
 *   espera en cada paso solo el trozo, y borraría los archivos del audio.
 */
export const DRAWING_VERSION = 3;

/**
 * Un elemento guardado que se pinta con un archivo: su URL deja de valer al
 * recargar, así que va el número de su archivo (null si no se pudo guardar).
 */
type WithSavedFile<E> = E extends SourceFileElement
  ? Omit<E, "src"> & { file: number | null }
  : never;

/** Un trazo o un elemento guardado. */
export type SavedEntry =
  Exclude<LogEntry, SourceFileElement> | WithSavedFile<SourceFileElement>;

/** El audio, con los números de sus archivos. */
export interface SavedAudio extends Omit<AudioClip, "file" | "cover"> {
  file: number;
  cover: number | null;
}

/** Una versión del documento: los números de sus entradas, en orden. */
export interface SavedSnapshot {
  log: number[];
  backdrop: Backdrop;
  /** Falta en los pasos del historial de un video: va en `videoEdits`. */
  audio?: SavedAudio | null;
}

/** Un paso del historial del video. */
export interface SavedVideoSnapshot {
  videoClip: VideoClip | null;
  audio: SavedAudio | null;
}

/** El trozo y el volumen del video, y los pasos de su historial. */
export interface SavedVideoEdits {
  videoClip: VideoClip | null;
  /** Hasta la versión 2, cada paso era solo el trozo. */
  videoPast: (SavedVideoSnapshot | VideoClip | null)[];
  videoFuture: (SavedVideoSnapshot | VideoClip | null)[];
}

/** El documento y su historial, sin las entradas ni los archivos. */
export interface SavedDrawing {
  canvasSize: Size;
  /** El archivo de la foto o del video (null en un lienzo en blanco). */
  background: { kind: "photo" | "video"; file: number } | null;
  /** Por dónde iba el video, en segundos. */
  videoSeconds: number;
  current: SavedSnapshot;
  past: SavedSnapshot[];
  future: SavedSnapshot[];
  /**
   * El trozo y el volumen del video, con su historial. Falta en los dibujos
   * guardados antes de poder recortarlo.
   */
  videoEdits?: SavedVideoEdits;
  brush: BrushState;
  mode: EditorMode;
  selectedElementId: string | null;
  shownNotificationId: string | null;
}
