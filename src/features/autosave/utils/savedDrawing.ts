import type {
  AudioClip,
  Backdrop,
  BrushState,
  ImageElement,
  LogEntry,
  Mode,
  Size,
} from "../../../editor/model/types";

/**
 * El formato en que se guarda un dibujo. Hay dibujos guardados con versiones
 * anteriores de la app: al añadir algo al documento, los que no lo tienen
 * deben abrirse igual (con un valor por defecto en `restoreDrawing`). Se sube
 * solo si una versión anterior de la app no podría abrir lo que se guarda:
 * así, en vez de abrirlo mal, no lo abre.
 */
export const DRAWING_VERSION = 1;

/** Una imagen guardada: su URL deja de valer al recargar; va su archivo. */
export interface SavedImage extends Omit<ImageElement, "src"> {
  /** El número de su archivo (null si no se pudo guardar). */
  file: number | null;
}

/** Un trazo o un elemento guardado. */
export type SavedEntry = Exclude<LogEntry, ImageElement> | SavedImage;

/** El audio, con los números de sus archivos. */
export interface SavedAudio extends Omit<AudioClip, "file" | "cover"> {
  file: number;
  cover: number | null;
}

/** Una versión del documento: los números de sus entradas, en orden. */
export interface SavedSnapshot {
  log: number[];
  backdrop: Backdrop;
  audio: SavedAudio | null;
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
  brush: BrushState;
  mode: Exclude<Mode, "home">;
  selectedElementId: string | null;
  shownNotificationId: string | null;
}
