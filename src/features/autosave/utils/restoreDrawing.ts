import {
  mainTextColor,
  textDesignOf,
  textFillPatch,
} from "../../../editor/elements/textDesign";
import {
  createDefaultTextStyle,
  createInitialBrushState,
} from "../../../editor/model/factories";
import type {
  AudioClip,
  BrushState,
  LogEntry,
  MusicCardElement,
  SourceFileElement,
  TextElement,
} from "../../../editor/model/types";
import {
  EMPTY_PHOTO,
  type DocumentSnapshot,
  type RestoredDocument,
  type VideoSnapshot,
} from "../../../editor/store/editorStore";
import { openImageFile, openVideoFile } from "../../home";
import { reinsertFile } from "../../images";
import { createDrawingRecorder, type DrawingRecorder } from "./drawingRecorder";
import type {
  SavedAudio,
  SavedDrawing,
  SavedEntry,
  SavedSnapshot,
  SavedVideoEdits,
  SavedVideoSnapshot,
} from "./savedDrawing";

const UNTOUCHED_VIDEO: SavedVideoEdits = {
  videoClip: null,
  videoPast: [],
  videoFuture: [],
};

/** Todos los números de las entradas que usa un dibujo guardado. */
export const entryNumbersIn = ({ current, past, future }: SavedDrawing) => [
  ...new Set([current, ...past, ...future].flatMap(({ log }) => log)),
];

/** Un paso del historial del video. Hasta la versión 2, era solo el trozo. */
const toVideoSnapshot = (
  step: SavedVideoEdits["videoPast"][number]
): SavedVideoSnapshot =>
  step && "videoClip" in step ? step : { videoClip: step, audio: null };

/** Todos los números de los archivos que usa un dibujo guardado. */
export const fileNumbersIn = (
  { background, current, past, future, videoEdits }: SavedDrawing,
  entries: ReadonlyMap<number, SavedEntry>
) => {
  const numbers = new Set<number | null>([background?.file ?? null]);
  const { videoPast, videoFuture } = videoEdits ?? UNTOUCHED_VIDEO;
  const videoSteps = [...videoPast, ...videoFuture].map(toVideoSnapshot);
  for (const { audio } of [current, ...past, ...future, ...videoSteps]) {
    numbers.add(audio?.file ?? null).add(audio?.cover ?? null);
  }
  for (const entry of entries.values()) {
    if ("file" in entry) numbers.add(entry.file);
  }
  return [...numbers].filter((number) => number !== null);
};

/**
 * Un texto guardado. A uno de una versión anterior le faltan los ajustes que
 * se añadieron después: van con su valor de partida.
 */
const restoreText = (text: TextElement): TextElement => {
  const start = createDefaultTextStyle();
  const restored = {
    ...start,
    ...text,
    background: { ...start.background, ...text.background },
  };
  return "isMainColorInText" in text ? restored : withFirstDesign(restored);
};

/**
 * Un texto de antes de «Color principal»: se ve igual. Si no tiene caja, la que
 * guarda pasa al color que acompaña al de sus letras, el que llevará al ponerla.
 * «Restablecer» lo deja con el diseño y el color con que se abre.
 */
const withFirstDesign = (text: TextElement): TextElement => ({
  ...text,
  ...(!text.background.isEnabled && textFillPatch(text, text)),
  barStyle: {
    ...text.barStyle,
    design: textDesignOf(text),
    mainColor: mainTextColor(text),
  },
});

/** Una tarjeta guardada antes de tener lista de colores: en blanco o negro. */
const FIRST_CARD_COLOR: Pick<MusicCardElement, "color"> = { color: 0 };

const restoreEntry = (
  entry: Exclude<LogEntry, SourceFileElement>
): LogEntry => {
  switch (entry.whatTask) {
    case "text":
      return restoreText(entry);
    case "musicCard":
      return { ...FIRST_CARD_COLOR, ...entry };
    default:
      return entry;
  }
};

/**
 * Las entradas del dibujo: las imágenes, GIFs, stickers y fotos con marco,
 * con una URL nueva cada archivo.
 */
const restoreEntries = async (
  saved: ReadonlyMap<number, SavedEntry>,
  files: ReadonlyMap<number, File>
) => {
  const urls = new Map<number, Promise<string>>();
  const urlOf = (number: number, file: File) => {
    const url = urls.get(number) ?? reinsertFile(file);
    urls.set(number, url);
    return url;
  };
  const entries = new Map<number, LogEntry>();
  for (const [number, entry] of saved) {
    if (!("file" in entry)) {
      entries.set(number, restoreEntry(entry));
      continue;
    }
    const { file: fileNumber, ...element } = entry;
    const file = fileNumber === null ? undefined : files.get(fileNumber);
    // Si falta su archivo, se abre lo demás.
    if (fileNumber === null || !file) continue;
    entries.set(number, { ...element, src: await urlOf(fileNumber, file) });
  }
  return entries;
};

/**
 * El pincel guardado. A un dibujo de una versión anterior le faltan los
 * pinceles que se añadieron después: van con sus ajustes de partida.
 */
const restoreBrush = (brush: BrushState): BrushState => {
  const initial = createInitialBrushState();
  return {
    ...initial,
    ...brush,
    settings: { ...initial.settings, ...brush.settings },
  };
};

/**
 * Lo que le falta a un audio de una versión anterior: las bandas, que lee
 * `restoreWaveform`, y cuándo empieza (en una foto, siempre al principio).
 */
const FIRST_AUDIO: Pick<AudioClip, "bandLevels" | "startsAt"> = {
  bandLevels: null,
  startsAt: 0,
};

const openBackground = async (
  { background }: SavedDrawing,
  files: ReadonlyMap<number, File>
) => {
  if (!background) return null;
  const file = files.get(background.file);
  if (!file) throw new Error("Falta la foto o el video del dibujo guardado");
  return background.kind === "video"
    ? openVideoFile(file)
    : openImageFile(file);
};

/**
 * Vuelve a armar el documento con lo que se guardó de él. También da el
 * `recorder` que sabe qué está ya guardado: así, seguir editándolo solo
 * escribe lo nuevo.
 */
export const restoreDrawing = async (
  drawing: SavedDrawing,
  savedEntries: ReadonlyMap<number, SavedEntry>,
  files: ReadonlyMap<number, File>
): Promise<{
  document: Omit<RestoredDocument, "documentId">;
  recorder: DrawingRecorder;
}> => {
  const [background, entries] = await Promise.all([
    openBackground(drawing, files),
    restoreEntries(savedEntries, files),
  ]);

  // Los pasos del historial comparten logs y audios: se arman una sola vez.
  const logs = new Map<number[], LogEntry[]>();
  const restoreLog = (numbers: number[]) => {
    let log = logs.get(numbers);
    if (!log) {
      log = numbers.flatMap((number) => entries.get(number) ?? []);
      logs.set(numbers, log);
    }
    return log;
  };
  const audios = new Map<SavedAudio, AudioClip | null>();
  const restoreAudio = (saved: SavedAudio) => {
    let audio = audios.get(saved);
    if (audio === undefined) {
      const file = files.get(saved.file);
      const cover =
        saved.cover === null ? null : (files.get(saved.cover) ?? null);
      audio = file ? { ...FIRST_AUDIO, ...saved, file, cover } : null;
      audios.set(saved, audio);
    }
    return audio;
  };
  const hasVideo = drawing.background?.kind === "video";
  const restoreSnapshot = ({
    log,
    backdrop,
    audio,
  }: SavedSnapshot): DocumentSnapshot => ({
    log: restoreLog(log),
    backdrop,
    // Un video de la versión 2 lo tiene, vacío: deshacer quitaría el audio.
    ...(!hasVideo && { audio: audio ? restoreAudio(audio) : null }),
  });
  const restoreVideoSnapshot = (
    step: SavedVideoEdits["videoPast"][number]
  ): VideoSnapshot => {
    const { videoClip, audio } = toVideoSnapshot(step);
    return { videoClip, audio: audio && restoreAudio(audio) };
  };

  const { log, backdrop } = restoreSnapshot(drawing.current);
  const { audio } = drawing.current;
  const videoEdits = drawing.videoEdits ?? UNTOUCHED_VIDEO;
  const hasEntry = (id: string | null) => log.some((entry) => entry.id === id);
  const isSelectionKept = hasEntry(drawing.selectedElementId);
  // El modo Texto es para el elemento seleccionado (`modeForSelection`).
  const canKeepMode = drawing.mode !== "text" || isSelectionKept;
  return {
    document: {
      canvasSize: drawing.canvasSize,
      photo: background ?? { ...EMPTY_PHOTO },
      log,
      backdrop,
      audio: audio ? restoreAudio(audio) : null,
      past: drawing.past.map(restoreSnapshot),
      future: drawing.future.map(restoreSnapshot),
      videoClip: videoEdits.videoClip,
      videoPast: videoEdits.videoPast.map(restoreVideoSnapshot),
      videoFuture: videoEdits.videoFuture.map(restoreVideoSnapshot),
      brush: restoreBrush(drawing.brush),
      mode: canKeepMode ? drawing.mode : "draw",
      selectedElementId: isSelectionKept ? drawing.selectedElementId : null,
      shownNotificationId: drawing.shownNotificationId,
    },
    recorder: createDrawingRecorder({ entries, files }),
  };
};
