import { useStore } from "zustand";
import { devtools } from "zustand/middleware";
import { createStore } from "zustand/vanilla";
import { createId } from "../../lib/createId";
import type { AudioWaveform } from "../../lib/audio/audioFile";
import { restyleMusicCard } from "../elements/musicCard/musicCardLayout";
import {
  editNotificationInSequence,
  notificationTimeLimit,
  placeAfterLast,
  swapWithNeighbor,
  sortByStart,
} from "../elements/notification/notificationSequence";
import { canFillCanvas, getBrushPreset } from "../engine/brushes/presets";
import {
  DEFAULT_CANVAS_SIZE,
  createImageElement,
  createInitialBrushState,
  createMusicCardElement,
  createNotificationElement,
  createPhotoFrameElement,
  createInitialBackdrop,
  createStroke,
  createTextElement,
  createDateElement,
  createTimeElement,
  createWeatherElement,
} from "../model/factories";
import {
  isEditorElement,
  isGooeyLimitReached,
  isGooeyText,
  isMusicCardElement,
  isNotificationElement,
  isPhotoFrameElement,
  isStroke,
  isTextElement,
  isTimeDateElement,
  isWeatherElement,
  type AudioClip,
  type Backdrop,
  type BrushPresetId,
  type BrushState,
  type BrushSettings,
  type DateElement,
  type EditorElement,
  type ImageElement,
  type LogEntry,
  type Mode,
  type MusicCardElement,
  type MusicCardStyle,
  type NewDate,
  type NewImage,
  type NewMusicCard,
  type NewPhotoFrame,
  type NewTime,
  type NewWeather,
  type NotificationElement,
  type Photo,
  type PhotoFrameElement,
  type Point,
  type Rgba,
  type Size,
  type StampShape,
  type Status,
  type StrokeEntry,
  type TextElement,
  type TextStyle,
  type TimeElement,
  type VideoClip,
  type WeatherElement,
} from "../model/types";
import {
  isAtStackEdge,
  zIndexAtStackEdge,
  type StackEdge,
} from "../model/stacking";
import { isSameVideoClip, isWholeVideo } from "../model/videoClip";
import { watchVideo } from "./videoLifecycle";

/** Lo que guarda cada paso del historial del dibujo. */
export interface DocumentSnapshot {
  log: LogEntry[];
  backdrop: Backdrop;
  /** Solo en una foto o un lienzo: el de un video va en `VideoSnapshot`. */
  audio?: AudioClip | null;
}

/** Lo que guarda cada paso del historial del video. */
export interface VideoSnapshot {
  videoClip: VideoClip | null;
  audio: AudioClip | null;
}

export interface EditorState {
  /**
   * Qué documento es: cambia al abrir una foto o un video y al empezar un
   * lienzo. Es null hasta que se abre el primero. Con él se guarda el dibujo.
   */
  documentId: string | null;
  mode: Mode;
  status: Status;
  canvasSize: Size;
  /**
   * La foto o el video abiertos (no están en el historial: abrir otro
   * empieza de cero).
   */
  photo: Photo;
  /** Capa de color o degradado (fondo, o filtro sobre la foto). */
  backdrop: Backdrop;
  /**
   * El audio que suena al exportar como video (null = sin audio). Con un
   * video de fondo se mezcla con su sonido, y va en el historial del video.
   */
  audio: AudioClip | null;
  /**
   * El trozo y el volumen del video de fondo (null = entero y a todo
   * volumen, o sin video). Para leerlo, `selectVideoClip`.
   */
  videoClip: VideoClip | null;
  /** Contenido del documento: trazos y elementos (texto, imágenes) en orden. */
  log: LogEntry[];
  /**
   * Historial: versiones anteriores (`past`) y deshechas (`future`) del log.
   * El log es inmutable, así que cada versión solo guarda referencias: no
   * copia los trazos.
   */
  past: DocumentSnapshot[];
  future: DocumentSnapshot[];
  /**
   * El historial del video, aparte del del dibujo: versiones anteriores y
   * deshechas de `videoClip` y de su `audio`. Recortar y dibujar son trabajos
   * distintos, en secciones distintas: deshacer en una no cambia lo de la otra.
   */
  videoPast: VideoSnapshot[];
  videoFuture: VideoSnapshot[];
  selectedElementId: string | null;
  /** Texto que se está editando con el textarea (null = ninguno). */
  editingTextId: string | null;
  /** Notificación que se está editando en su panel (null = ninguna). */
  editingNotificationId: string | null;
  /**
   * El panel «Audio» está abierto: el del audio del documento y el de la
   * tarjeta de la canción.
   */
  isEditingAudio: boolean;
  /** El panel «Clima» está abierto (solo hay un clima: no hace falta su id). */
  isEditingWeather: boolean;
  /**
   * El sticker de hora o de fecha cuyo panel está abierto (null = ninguno).
   * Qué panel es se sabe por su tipo.
   */
  editingTimeDateId: string | null;
  /** La foto con marco cuyo panel está abierto (null = ninguna). */
  editingPhotoFrameId: string | null;
  /**
   * La última notificación elegida: en una foto o un lienzo, es la que se ve
   * en el lienzo, quieta y abierta, y la que sale en la imagen exportada (ver
   * `selectShownNotificationId`). No está en el historial.
   */
  shownNotificationId: string | null;
  /**
   * Clave del último cambio de un elemento. Un cambio con la misma clave
   * (p. ej. arrastrar el slider de tamaño) se junta con el anterior en un
   * solo paso del historial, hasta que termina el gesto (`endMerge`).
   */
  lastMergeKey: string | null;
  brush: BrushState;
}

/** Campos editables de una foto con marco. */
export type PhotoFramePatch = Partial<
  Omit<PhotoFrameElement, "id" | "whatTask">
>;

/** Campos editables de un elemento (el id y el tipo no cambian). */
export type ElementPatch =
  | Partial<Omit<TextElement, "id" | "whatTask">>
  | Partial<Omit<ImageElement, "id" | "whatTask">>
  | Partial<Omit<MusicCardElement, "id" | "whatTask">>
  | Partial<Omit<NotificationElement, "id" | "whatTask">>
  | Partial<Omit<WeatherElement, "id" | "whatTask">>
  | Partial<Omit<TimeElement, "id" | "whatTask">>
  | Partial<Omit<DateElement, "id" | "whatTask">>
  | PhotoFramePatch;

/** Un documento guardado, listo para seguir editándolo donde se dejó. */
export type RestoredDocument = Pick<
  EditorState,
  | "documentId"
  | "mode"
  | "canvasSize"
  | "photo"
  | "backdrop"
  | "audio"
  | "videoClip"
  | "log"
  | "past"
  | "future"
  | "videoPast"
  | "videoFuture"
  | "selectedElementId"
  | "shownNotificationId"
  | "brush"
>;

/** Lo que se cambia de una notificación desde su panel. */
export type NotificationPatch = Partial<
  Omit<NotificationElement, "id" | "whatTask" | "zIndex" | "isFlipped">
>;

export interface EditorActions {
  setMode: (mode: Mode) => void;
  setStatus: (status: Status) => void;
  /**
   * Abre una imagen o un video nuevos: cambia el tamaño del lienzo y empieza
   * de cero.
   */
  loadPhoto: (payload: Photo & { size: Size }) => void;
  /**
   * Documento en blanco de `size`: sin foto, sin capa de color, sin dibujo
   * y sin historial. Abre el editor en modo Dibujar.
   */
  newDocument: (size: Size) => void;
  /** Vuelve a abrir un documento guardado, con su historial. */
  restoreDocument: (document: RestoredDocument) => void;
  /**
   * Cambia la capa de color o degradado (un paso del historial). Con
   * `mergeKey`, los cambios seguidos con la misma clave (arrastrar una parada,
   * el dial…) se juntan en un solo paso mientras dura el gesto.
   */
  setBackdrop: (backdrop: Backdrop, mergeKey?: string) => void;
  /**
   * Pone, cambia o quita (null) el audio: un paso del historial (con un video
   * de fondo, del historial del video). Con `mergeKey`, los cambios seguidos con la misma clave (arrastrar el trozo
   * o el volumen) se juntan en un solo paso mientras dura el gesto.
   */
  setAudio: (audio: AudioClip | null, mergeKey?: string) => void;
  /**
   * Cambia el trozo o el volumen del video de fondo: un paso del historial del
   * video. Con `mergeKey`, como `setAudio`. Sin video no hace nada.
   */
  setVideoClip: (clip: VideoClip, mergeKey?: string) => void;
  /** Deshace y rehace los cambios del video y de su audio; el dibujo no cambia. */
  undoVideo: () => void;
  redoVideo: () => void;
  /**
   * Abre el panel «Audio», si hay audio. Mientras está abierto, suena.
   */
  startAudioEditing: () => void;
  stopAudioEditing: () => void;
  /**
   * Pone la tarjeta de la canción, por encima de todo, y la selecciona: un
   * paso del historial. Solo hay una, y solo con audio: si ya está, no hace
   * nada. Devuelve su id (null sin audio). Al quitar el audio, se quita.
   */
  addMusicCard: (card: NewMusicCard) => string | null;
  /**
   * Cambia el estilo de la tarjeta sin mover su centro, su giro ni su
   * escala: un paso del historial.
   */
  setMusicCardStyle: (style: MusicCardStyle) => void;
  /**
   * Cambia `previous` por `next` en el documento y en todo el historial, sin
   * crear un paso: completa un audio recién elegido cuando se termina de leer
   * (empieza en la parte más fuerte). Si el usuario ya lo cambió, lo suyo se
   * queda.
   */
  completeAudio: (previous: AudioClip, next: AudioClip) => void;
  /**
   * Pone la onda leída en todos los audios de `file` que aún no la
   * tienen, en el documento y en todo el historial, sin crear un paso: también
   * en los trozos que el usuario movió mientras se leía.
   */
  addAudioWaveform: (file: File, waveform: AudioWaveform) => void;
  /**
   * Cierra el paso que se estaba juntando (`mergeKey`): el próximo cambio,
   * aunque tenga la misma clave, es otro paso. Se llama al terminar un gesto
   * (ver `endMergeOnRelease`).
   */
  endMerge: () => void;

  addStroke: (stroke: StrokeEntry) => void;
  /**
   * Botón «Rellenar»: un trazo que cubre todo el lienzo con el pincel actual,
   * con su color y opacidad. El desenfoque desenfoca todo y un borrador lo
   * borra todo. Se puede deshacer.
   */
  fillCanvas: () => void;
  undo: () => void;
  redo: () => void;
  /** Borra todo el dibujo. Se puede deshacer. */
  clearLog: () => void;
  /**
   * Borra el dibujo y el audio, vuelve la capa de color o degradado a
   * "Ninguno" y vacía el historial: NO se puede deshacer. La foto se queda, y
   * el video también, entero y a todo volumen.
   */
  resetDrawing: () => void;

  /**
   * Texto nuevo (vacío) con su esquina en `position`; lo selecciona. En
   * `style`, lo que cambia del estilo de partida.
   */
  addText: (
    position: Point,
    fontSize: number,
    style?: Partial<TextStyle>
  ) => string;
  /**
   * Imágenes nuevas, por encima de todo y en orden (la última, arriba), en un
   * solo paso del historial: «Deshacer» las quita todas. Selecciona la
   * última. Devuelve sus ids.
   */
  addImages: (images: NewImage[]) => string[];
  /**
   * Cambia un elemento creando un paso del historial. Con `mergeKey`, los
   * cambios seguidos con la misma clave se juntan en un solo paso mientras
   * dura el gesto. El `barStyle` de un texto se suma al que tenía.
   */
  editElement: (id: string, patch: ElementPatch, mergeKey?: string) => void;
  /**
   * Copia un elemento con todo su estilo, movida `offset` (en píxeles del
   * documento), por encima de los demás, y la selecciona. Es un paso del
   * historial. Devuelve el id de la copia (null si el elemento no existe o
   * es la tarjeta de la canción o el clima, que son únicos, o una
   * notificación, que va en su propio momento). La hora, la fecha y las fotos
   * con marco, sí.
   */
  duplicateElement: (id: string, offset: Point) => string | null;
  /** Quita un elemento (se puede deshacer). Las notificaciones de después no se mueven. */
  removeElement: (id: string) => void;
  /**
   * Pone una notificación detrás de la última (`GAP_SECONDS` después, si
   * cabe), por encima de todo, y la selecciona: un paso del historial. Si no
   * cabe con lo que se queda, se queda lo mínimo. Devuelve su id, o null si
   * ya hay `MAX_NOTIFICATIONS` o no cabe en el video o el audio.
   */
  addNotification: () => string | null;
  /**
   * Cambia una notificación sin que se cruce con las demás (ver
   * `editNotificationInSequence`): empuja a las de después y no pasa de lo
   * que dura el video o el audio. Un paso del historial; con `mergeKey`, los
   * cambios seguidos (arrastrar un slider) se juntan en uno.
   */
  editNotification: (
    id: string,
    patch: NotificationPatch,
    mergeKey?: string
  ) => void;
  /**
   * Cambia de puesto la notificación `id` con la anterior (-1) o la
   * siguiente (1), sin salirse del tramo de las dos (`swapWithNeighbor`).
   * Un paso del historial.
   */
  moveNotification: (id: string, offset: -1 | 1) => void;
  /** Abre el panel de la notificación `id` y la elige (`shownNotificationId`). */
  startNotificationEditing: (id: string) => void;
  stopNotificationEditing: () => void;
  /**
   * Pone el sticker de clima, por encima de todo, y lo selecciona: un paso
   * del historial. Solo hay uno: si ya está, no hace nada. Devuelve su id.
   */
  addWeather: (weather: NewWeather) => string;
  /** Abre el panel «Clima», si hay un clima. */
  startWeatherEditing: () => void;
  stopWeatherEditing: () => void;
  /**
   * Pone un sticker de hora (o de fecha) en su sitio, por encima de todo, y
   * lo selecciona: un paso del historial. Puede haber varios. Devuelve su id.
   */
  addTime: (time: NewTime) => string;
  addDate: (date: NewDate) => string;
  /** Abre el panel del sticker de hora o de fecha `id`. */
  startTimeDateEditing: (id: string) => void;
  stopTimeDateEditing: () => void;
  /**
   * Fotos con marco nuevas, por encima de todo y en orden, en un solo paso del
   * historial. Selecciona la última. Devuelve sus ids.
   */
  addPhotoFrames: (frames: readonly NewPhotoFrame[]) => string[];
  /** Cambia varias fotos con marco a la vez, en un solo paso del historial. */
  editPhotoFrames: (
    changes: readonly { id: string; patch: PhotoFramePatch }[]
  ) => void;
  /** Abre el panel de la foto con marco `id`. */
  startPhotoFrameEditing: (id: string) => void;
  stopPhotoFrameEditing: () => void;
  /**
   * Quita un texto que se acaba de crear y se dejó vacío, sin dejar rastro en
   * el historial (como si no se hubiera creado), aunque se le cambiara el
   * estilo mientras se escribía.
   */
  discardNewText: (id: string) => void;
  /**
   * Escribe en un texto recién creado, que hasta ahora estaba vacío en todas
   * las versiones del historial: `contentOf` da lo escrito y su sitio para
   * cada una. No es otro paso: «Deshacer» quita el texto, no lo deja vacío.
   */
  fillNewText: (
    id: string,
    contentOf: (version: TextElement) => Pick<TextElement, "text" | "x" | "y">
  ) => void;
  /**
   * Selecciona un elemento (null deselecciona). Si está abierto el panel de
   * un sticker, abre el del elegido, si tiene. No cambia el orden: para eso
   * están `bringElementToFront` y `sendElementToBack`.
   */
  selectElement: (id: string | null) => void;
  /**
   * Pone el elemento delante de todos los demás, en un paso del historial. Si
   * ya lo está, no hace nada.
   */
  bringElementToFront: (id: string) => void;
  /**
   * Pone el elemento detrás de todos los demás (pero encima del dibujo), en
   * un paso del historial. Si ya lo está, no hace nada.
   */
  sendElementToBack: (id: string) => void;
  startTextEditing: (id: string) => void;
  stopTextEditing: () => void;

  /** Elige un preset (pincel o borrador). */
  setBrushPreset: (id: BrushPresetId) => void;
  /** Vuelve al último pincel de dibujo usado. */
  selectDrawBrush: () => void;
  /** Vuelve al último borrador usado. */
  selectEraser: () => void;
  /** Ajustes del preset actual (cada preset recuerda los suyos). */
  setBrushSize: (size: number) => void;
  setBrushOpacity: (opacity: number) => void;
  setBrushStabilizer: (stabilizer: number) => void;
  /** Devuelve al preset actual sus ajustes de partida. */
  resetBrushSettings: () => void;
  /** Color compartido por todos los pinceles. */
  setBrushColor: (color: Rgba) => void;
  /** Figura que estampa el pincel de formas. */
  setBrushShape: (shape: StampShape) => void;
}

export type EditorStore = EditorState & EditorActions;

/** zIndex inicial de los elementos (por encima del lienzo en modo texto). */
const BASE_Z_INDEX = 15;

/** Pasos que se pueden deshacer. */
export const MAX_HISTORY = 100;

const getMaxZIndex = (log: LogEntry[]) =>
  log
    .filter(isEditorElement)
    .reduce((max, element) => Math.max(max, element.zIndex), BASE_Z_INDEX - 1);

/** La versión actual del documento, para guardarla en el historial. */
const snapshotOf = ({
  log,
  backdrop,
  audio,
  photo,
}: Omit<HistoryState, "past">): DocumentSnapshot =>
  // Con un video, sin `audio`: volver a este paso no cambia el que haya.
  photo.video ? { log, backdrop } : { log, backdrop, audio };

type HistoryState = Pick<
  EditorState,
  "log" | "backdrop" | "audio" | "photo" | "past"
>;

/**
 * Nueva versión del documento que se puede deshacer: guarda la actual en
 * `past` y vacía `future` (después de un cambio nuevo ya no se puede rehacer).
 */
const commitSnapshot = (state: HistoryState, next: DocumentSnapshot) => ({
  ...next,
  past: [...state.past, snapshotOf(state)].slice(-MAX_HISTORY),
  future: [],
  lastMergeKey: null,
});

/** Como `commitSnapshot`, cambiando el log y, si se pasa, la capa de color. */
const commit = (
  state: HistoryState,
  nextLog: LogEntry[],
  nextBackdrop: Backdrop = state.backdrop
) =>
  commitSnapshot(state, {
    ...snapshotOf(state),
    log: nextLog,
    backdrop: nextBackdrop,
  });

const videoSnapshotOf = ({
  videoClip,
  audio,
}: VideoSnapshot): VideoSnapshot => ({ videoClip, audio });

/** Como `commitSnapshot`, en el historial del video. */
const commitVideo = (
  state: VideoSnapshot & Pick<EditorState, "videoPast">,
  change: Partial<VideoSnapshot>
) => ({
  ...change,
  videoPast: [...state.videoPast, videoSnapshotOf(state)].slice(-MAX_HISTORY),
  videoFuture: [],
});

/**
 * Pasa por `replace` cada audio del documento y de los dos historiales, sin
 * crear un paso.
 */
const replaceAudio = (
  state: EditorState,
  replace: (audio: AudioClip) => AudioClip
) => {
  const inSnapshot = <Snapshot extends Pick<DocumentSnapshot, "audio">>(
    snapshot: Snapshot
  ): Snapshot => {
    if (!snapshot.audio) return snapshot;
    const audio = replace(snapshot.audio);
    return audio === snapshot.audio ? snapshot : { ...snapshot, audio };
  };
  return {
    audio: state.audio && replace(state.audio),
    past: state.past.map(inSnapshot),
    future: state.future.map(inSnapshot),
    videoPast: state.videoPast.map(inSnapshot),
    videoFuture: state.videoFuture.map(inSnapshot),
  };
};

const hasElement = (log: LogEntry[], id: string | null) =>
  id !== null && log.some((entry) => isEditorElement(entry) && entry.id === id);

/** El documento con `element` al final, seleccionado: un paso del historial. */
const withAddedElement = (state: HistoryState, element: EditorElement) => ({
  ...commit(state, [...state.log, element]),
  selectedElementId: element.id,
});

const withoutElement = (log: LogEntry[], id: string) =>
  log.filter((entry) => !(isEditorElement(entry) && entry.id === id));

const findMusicCard = (log: LogEntry[]) => log.find(isMusicCardElement);

/**
 * El modo Texto es para mover y editar el elemento seleccionado: si se queda
 * sin ninguno (se quita la selección o el elemento desaparece), se vuelve a
 * Dibujar, y así se puede dibujar enseguida. Salvo al salir de escribir un
 * texto que se dejó vacío: se sigue en Texto (ver `TextEditor`).
 */
const modeForSelection = (mode: Mode, selectedElementId: string | null) =>
  mode === "text" && selectedElementId === null ? "draw" : mode;

/**
 * En un video, la tarjeta de la canción se queda en el dibujo al quitar el
 * audio, sin verse: son dos historiales, y así vuelve con él al deshacer. Si
 * estaba seleccionada, deja de estarlo.
 */
const deselectHiddenCard = (
  state: Pick<EditorState, "log" | "mode" | "selectedElementId">,
  audio: AudioClip | null
) =>
  audio === null &&
  state.selectedElementId !== null &&
  findMusicCard(state.log)?.id === state.selectedElementId
    ? { selectedElementId: null, mode: modeForSelection(state.mode, null) }
    : {};

/**
 * Mantiene la selección y la edición solo si el elemento sigue existiendo
 * (y, sin selección, el modo Texto pasa a Dibujar).
 */
const keepElementUi = (
  log: LogEntry[],
  {
    mode,
    selectedElementId,
    editingTextId,
    editingNotificationId,
    isEditingWeather,
    editingTimeDateId,
    editingPhotoFrameId,
  }: Pick<
    EditorState,
    | "mode"
    | "selectedElementId"
    | "editingTextId"
    | "editingNotificationId"
    | "isEditingWeather"
    | "editingTimeDateId"
    | "editingPhotoFrameId"
  >
) => {
  const keptSelectionId = hasElement(log, selectedElementId)
    ? selectedElementId
    : null;
  return {
    mode: modeForSelection(mode, keptSelectionId),
    selectedElementId: keptSelectionId,
    editingTextId: hasElement(log, editingTextId) ? editingTextId : null,
    editingNotificationId: hasElement(log, editingNotificationId)
      ? editingNotificationId
      : null,
    isEditingWeather: isEditingWeather && log.some(isWeatherElement),
    editingTimeDateId: hasElement(log, editingTimeDateId)
      ? editingTimeDateId
      : null,
    editingPhotoFrameId: hasElement(log, editingPhotoFrameId)
      ? editingPhotoFrameId
      : null,
  };
};

/** Las notificaciones del documento, en el orden en que salen. */
const findNotifications = (log: LogEntry[]) =>
  sortByStart(log.filter(isNotificationElement));

/**
 * `log` con las notificaciones de `edited` en lugar de las suyas (las que
 * son el mismo objeto no se tocan).
 */
const withNotifications = (
  log: LogEntry[],
  edited: readonly NotificationElement[]
) => {
  const byId = new Map(
    edited.map((notification) => [notification.id, notification])
  );
  return log.map((entry) =>
    isNotificationElement(entry) ? (byId.get(entry.id) ?? entry) : entry
  );
};

const findElement = (log: LogEntry[], id: string) =>
  log.find(
    (entry): entry is EditorElement => isEditorElement(entry) && entry.id === id
  );

/** Lo que abre el panel de `element` (nada si no tiene: un texto, una imagen…). */
const openStickerPanel = (
  element: EditorElement | undefined
): Partial<EditorState> => {
  if (isNotificationElement(element)) {
    return {
      editingNotificationId: element.id,
      shownNotificationId: element.id,
    };
  }
  if (isMusicCardElement(element)) return { isEditingAudio: true };
  if (isWeatherElement(element)) return { isEditingWeather: true };
  if (isTimeDateElement(element)) return { editingTimeDateId: element.id };
  if (isPhotoFrameElement(element)) return { editingPhotoFrameId: element.id };
  return {};
};

/**
 * Con el panel de un sticker abierto, al elegir otro se abre el suyo (y el
 * `Panel` cierra el anterior): se sigue editando sin pulsar «Editar».
 */
const keepStickerPanelOpen = (
  state: EditorState,
  element: EditorElement | undefined
) => {
  const isPanelOpen =
    state.editingNotificationId !== null ||
    state.isEditingAudio ||
    state.isEditingWeather ||
    state.editingTimeDateId !== null ||
    state.editingPhotoFrameId !== null;
  return isPanelOpen ? openStickerPanel(element) : {};
};

const patchElement = (log: LogEntry[], id: string, patch: ElementPatch) =>
  log.map((entry) =>
    isEditorElement(entry) && entry.id === id
      ? ({ ...entry, ...patch } as LogEntry)
      : entry
  );

/** `patch` con lo que ya se había elegido en la barra del texto. */
const withPreviousBarStyle = (
  log: LogEntry[],
  id: string,
  patch: ElementPatch
): ElementPatch => {
  const element = findElement(log, id);
  if (!isTextElement(element) || !("barStyle" in patch)) return patch;
  return { ...patch, barStyle: { ...element.barStyle, ...patch.barStyle } };
};

/**
 * `log` con el texto `id` sin «Fondo líquido» si con él habría más de
 * `maxGooeyTexts()`. Se mira en todo lo que puede dárselo: el botón (que ya
 * se ve desactivado), un texto nuevo que lo hereda, una copia y volver a
 * poner la caja a un texto que lo tenía (sin caja, no cuenta).
 */
const limitGooeyText = (log: LogEntry[], id: string) => {
  const element = findElement(log, id);
  if (!isGooeyText(element) || !isGooeyLimitReached(log, id)) return log;
  return patchElement(log, id, {
    background: { ...element.background, isGooey: false },
  });
};

/**
 * Lleva un elemento delante (o detrás) de todos los demás: un paso del
 * historial, o nada si ya está ahí o no existe.
 */
const moveToStackEdge = (state: HistoryState, id: string, edge: StackEdge) => {
  const elements = state.log.filter(isEditorElement);
  const element = elements.find((candidate) => candidate.id === id);
  if (!element || isAtStackEdge(elements, element, edge)) return {};
  const others = elements.filter((other) => other.id !== id);
  const zIndex = zIndexAtStackEdge(others, edge);
  return commit(state, patchElement(state.log, id, { zIndex }));
};

/** Sin foto ni video: el fondo de un lienzo en blanco. */
export const EMPTY_PHOTO: Photo = {
  source: null,
  preview: null,
  mimeType: null,
  fileName: null,
  file: null,
  video: null,
};

/**
 * Lo que se vacía al empezar un documento (foto nueva o lienzo en blanco):
 * dibujo, capa de color, audio, trozo del video, selección y los dos
 * historiales. No se puede deshacer, por eso la UI pide confirmación si había
 * algo.
 */
const createDocumentReset = () => ({
  backdrop: createInitialBackdrop(),
  audio: null,
  videoClip: null,
  log: [],
  past: [],
  future: [],
  videoPast: [],
  videoFuture: [],
  selectedElementId: null,
  editingTextId: null,
  editingNotificationId: null,
  isEditingAudio: false,
  isEditingWeather: false,
  editingTimeDateId: null,
  editingPhotoFrameId: null,
  shownNotificationId: null,
  lastMergeKey: null,
});

export const createInitialState = (): EditorState => ({
  documentId: null,
  mode: "home",
  status: "idle",
  canvasSize: { ...DEFAULT_CANVAS_SIZE },
  photo: { ...EMPTY_PHOTO },
  backdrop: createInitialBackdrop(),
  audio: null,
  videoClip: null,
  log: [],
  past: [],
  future: [],
  videoPast: [],
  videoFuture: [],
  selectedElementId: null,
  editingTextId: null,
  editingNotificationId: null,
  isEditingAudio: false,
  isEditingWeather: false,
  editingTimeDateId: null,
  editingPhotoFrameId: null,
  shownNotificationId: null,
  lastMergeKey: null,
  brush: createInitialBrushState(),
});

/**
 * Lo que ve Redux DevTools: el estado sin los puntos de los trazos ni las
 * versiones del historial, solo cuántos hay. La extensión serializa el estado
 * en cada cambio; con muchos trazos eso hacía lenta la app y avisaba de que el
 * estado era demasiado grande.
 */
const summarizeStateForDevtools = (state: EditorStore) => ({
  ...state,
  log: state.log.map((entry) =>
    isStroke(entry) ? { ...entry, points: entry.points.length } : entry
  ),
  past: state.past.length,
  future: state.future.length,
});

/**
 * Botones de Redux DevTools que se dejan. Se quitan los que devuelven al store
 * un estado guardado en DevTools (saltar, saltarse o reordenar acciones,
 * importar, conservar al recargar): solo tiene el resumen, sin los puntos.
 */
const DEVTOOLS_FEATURES = {
  pause: true,
  lock: true,
  export: true,
  dispatch: true,
  test: true,
};

/** El store con su estado y sus acciones (ver `createEditorStore`). */
const createStateStore = (initialState?: Partial<EditorState>) =>
  createStore<EditorStore>()(
    devtools(
      (set, get) => {
        const updateBrush = (name: string, patch: Partial<BrushSettings>) =>
          set(
            ({ brush }) => ({
              brush: {
                ...brush,
                settings: {
                  ...brush.settings,
                  [brush.presetId]: {
                    ...brush.settings[brush.presetId],
                    ...patch,
                  },
                },
              },
            }),
            false,
            name
          );

        return {
          ...createInitialState(),
          ...initialState,

          setMode: (mode) => set({ mode }, false, "setMode"),
          setStatus: (status) => set({ status }, false, "setStatus"),

          newDocument: (size) =>
            set(
              {
                ...createDocumentReset(),
                documentId: createId(),
                photo: { ...EMPTY_PHOTO },
                canvasSize: { ...size },
                mode: "draw",
              },
              false,
              "newDocument"
            ),

          loadPhoto: ({ size, ...photo }) =>
            set(
              {
                ...createDocumentReset(),
                documentId: createId(),
                photo,
                canvasSize: size,
              },
              false,
              "loadPhoto"
            ),

          restoreDocument: (document) =>
            set(
              { ...createDocumentReset(), ...document },
              false,
              "restoreDocument"
            ),

          setBackdrop: (backdrop, mergeKey) =>
            set(
              (state) =>
                // Mismo ajuste que el anterior: se actualiza el último paso.
                mergeKey && mergeKey === state.lastMergeKey
                  ? { backdrop }
                  : {
                      ...commit(state, state.log, backdrop),
                      lastMergeKey: mergeKey ?? null,
                    },
              false,
              "setBackdrop"
            ),

          setAudio: (audio, mergeKey) =>
            set(
              (state) => {
                // Mismo gesto que el anterior: se actualiza el último paso.
                if (mergeKey && mergeKey === state.lastMergeKey) {
                  return { audio };
                }
                if (state.photo.video) {
                  return {
                    ...commitVideo(state, { audio }),
                    lastMergeKey: mergeKey ?? null,
                    ...deselectHiddenCard(state, audio),
                  };
                }
                // Sin audio, la tarjeta de la canción no tiene qué mostrar: se
                // va en el mismo paso.
                const card = audio ? undefined : findMusicCard(state.log);
                const log = card
                  ? withoutElement(state.log, card.id)
                  : state.log;
                return {
                  ...commitSnapshot(state, {
                    ...snapshotOf(state),
                    log,
                    audio,
                  }),
                  lastMergeKey: mergeKey ?? null,
                  ...(card ? keepElementUi(log, state) : {}),
                };
              },
              false,
              "setAudio"
            ),

          setVideoClip: (clip, mergeKey) =>
            set(
              (state) => {
                const { video } = state.photo;
                if (!video) return {};
                // Vuelto a como estaba, es como no haberlo tocado: no cuenta
                // como edición ni se vuelve a codificar el sonido al exportar.
                const isUntouched =
                  clip.volume === 1 && isWholeVideo(clip, video.duration);
                const videoClip = isUntouched ? null : clip;
                // Un asa que ya está en su tope no deja un paso que no hace
                // nada al deshacer.
                if (isSameVideoClip(videoClip, state.videoClip)) return {};
                // Mismo gesto que el anterior: se actualiza el último paso.
                if (mergeKey && mergeKey === state.lastMergeKey) {
                  return { videoClip };
                }
                return {
                  ...commitVideo(state, { videoClip }),
                  lastMergeKey: mergeKey ?? null,
                };
              },
              false,
              "setVideoClip"
            ),

          undoVideo: () =>
            set(
              (state) => {
                const previous = state.videoPast.at(-1);
                if (!previous) return {};
                return {
                  ...previous,
                  videoPast: state.videoPast.slice(0, -1),
                  videoFuture: [...state.videoFuture, videoSnapshotOf(state)],
                  lastMergeKey: null,
                  ...deselectHiddenCard(state, previous.audio),
                };
              },
              false,
              "undoVideo"
            ),

          redoVideo: () =>
            set(
              (state) => {
                const next = state.videoFuture.at(-1);
                if (!next) return {};
                return {
                  ...next,
                  videoPast: [...state.videoPast, videoSnapshotOf(state)],
                  videoFuture: state.videoFuture.slice(0, -1),
                  lastMergeKey: null,
                  ...deselectHiddenCard(state, next.audio),
                };
              },
              false,
              "redoVideo"
            ),

          completeAudio: (previous, next) =>
            set(
              (state) =>
                replaceAudio(state, (audio) =>
                  audio === previous ? next : audio
                ),
              false,
              "completeAudio"
            ),

          addAudioWaveform: (file, waveform) =>
            set(
              (state) => {
                // Un mismo audio puede estar en varios pasos: cada uno se
                // cambia por la misma copia, para que sigan siendo el mismo.
                const completed = new Map<AudioClip, AudioClip>();
                return replaceAudio(state, (audio) => {
                  if (audio.file !== file) return audio;
                  if (audio.peaks && audio.bandLevels) return audio;
                  let next = completed.get(audio);
                  if (!next) {
                    next = { ...audio, ...waveform };
                    completed.set(audio, next);
                  }
                  return next;
                });
              },
              false,
              "addAudioWaveform"
            ),

          endMerge: () => {
            // Se llama en cada pointerup: sin paso abierto, sin avisar a nadie.
            if (get().lastMergeKey !== null) {
              set({ lastMergeKey: null }, false, "endMerge");
            }
          },

          addStroke: (stroke) =>
            set(
              (state) => commit(state, [...state.log, stroke]),
              false,
              "addStroke"
            ),

          fillCanvas: () => {
            const { brush } = get();
            if (!canFillCanvas(brush.presetId)) return;
            get().addStroke({
              ...createStroke({
                brush: brush.presetId,
                settings: brush.settings[brush.presetId],
                color: brush.color,
              }),
              isFill: true,
            });
          },

          // Deshacer y rehacer restauran la versión EXACTA del log: todos los
          // cambios de los elementos (mover, girar, estilo…) son pasos del
          // historial.
          undo: () =>
            set(
              (state) => {
                const previous = state.past.at(-1);
                if (!previous) return {};
                return {
                  ...previous,
                  past: state.past.slice(0, -1),
                  future: [...state.future, snapshotOf(state)],
                  lastMergeKey: null,
                  ...keepElementUi(previous.log, state),
                };
              },
              false,
              "undo"
            ),

          redo: () =>
            set(
              (state) => {
                const next = state.future.at(-1);
                if (!next) return {};
                return {
                  ...next,
                  past: [...state.past, snapshotOf(state)].slice(-MAX_HISTORY),
                  future: state.future.slice(0, -1),
                  lastMergeKey: null,
                  ...keepElementUi(next.log, state),
                };
              },
              false,
              "redo"
            ),

          clearLog: () =>
            set(
              (state) =>
                state.log.length
                  ? { ...commit(state, []), ...keepElementUi([], state) }
                  : {},
              false,
              "clearLog"
            ),

          resetDrawing: () =>
            set(
              (state) => ({
                ...createDocumentReset(),
                mode: modeForSelection(state.mode, null),
              }),
              false,
              "resetDrawing"
            ),

          addText: (position, fontSize, style) => {
            const id = createId();
            set(
              (state) => ({
                ...commit(
                  state,
                  limitGooeyText(
                    [
                      ...state.log,
                      createTextElement({
                        id,
                        zIndex: getMaxZIndex(state.log) + 1,
                        position,
                        fontSize,
                        style,
                      }),
                    ],
                    id
                  )
                ),
                selectedElementId: id,
              }),
              false,
              "addText"
            );
            return id;
          },

          addImages: (images) => {
            // Sin imágenes no hay paso: un paso vacío en el historial haría
            // que «Deshacer» no hiciera nada la primera vez.
            if (images.length === 0) return [];
            const ids = images.map(() => createId());
            set(
              (state) => {
                const topZIndex = getMaxZIndex(state.log);
                const elements = images.map((image, index) =>
                  createImageElement({
                    ...image,
                    id: ids[index],
                    zIndex: topZIndex + 1 + index,
                  })
                );
                return {
                  ...commit(state, [...state.log, ...elements]),
                  selectedElementId: ids[ids.length - 1],
                };
              },
              false,
              "addImages"
            );
            return ids;
          },

          editElement: (id, patch, mergeKey) =>
            set(
              (state) => {
                if (!hasElement(state.log, id)) return {};
                const log = limitGooeyText(
                  patchElement(
                    state.log,
                    id,
                    withPreviousBarStyle(state.log, id, patch)
                  ),
                  id
                );
                // Mismo cambio que el anterior (p. ej. arrastrando un slider):
                // se actualiza el último paso en lugar de crear uno nuevo.
                if (mergeKey && mergeKey === state.lastMergeKey) {
                  return { log };
                }
                return {
                  ...commit(state, log),
                  lastMergeKey: mergeKey ?? null,
                };
              },
              false,
              "editElement"
            ),

          startAudioEditing: () =>
            set(
              ({ audio }) => (audio ? { isEditingAudio: true } : {}),
              false,
              "startAudioEditing"
            ),

          stopAudioEditing: () =>
            set({ isEditingAudio: false }, false, "stopAudioEditing"),

          addMusicCard: (card) => {
            const { log, audio } = get();
            const existing = findMusicCard(log);
            if (existing) return existing.id;
            if (!audio) return null;
            const id = createId();
            set(
              (state) => ({
                ...commit(state, [
                  ...state.log,
                  createMusicCardElement({
                    ...card,
                    id,
                    zIndex: getMaxZIndex(state.log) + 1,
                  }),
                ]),
                selectedElementId: id,
              }),
              false,
              "addMusicCard"
            );
            return id;
          },

          setMusicCardStyle: (style) =>
            set(
              (state) => {
                const card = findMusicCard(state.log);
                if (!card || card.style === style) return {};
                return commit(
                  state,
                  patchElement(
                    state.log,
                    card.id,
                    restyleMusicCard(card, style)
                  )
                );
              },
              false,
              "setMusicCardStyle"
            ),

          addNotification: () => {
            const { log, canvasSize } = get();
            const notifications = findNotifications(log);
            const draft = createNotificationElement({
              id: createId(),
              zIndex: getMaxZIndex(log) + 1,
              previous: notifications.at(-1) ?? null,
              canvasSize,
            });
            const place = placeAfterLast(
              notifications,
              draft,
              notificationTimeLimit(get())
            );
            if (!place) return null;
            const notification = { ...draft, ...place };
            set(
              (state) => ({
                ...commit(state, [...state.log, notification]),
                selectedElementId: notification.id,
                shownNotificationId: notification.id,
              }),
              false,
              "addNotification"
            );
            return notification.id;
          },

          editNotification: (id, patch, mergeKey) =>
            set(
              (state) => {
                if (!hasElement(state.log, id)) return {};
                const edited = editNotificationInSequence(
                  findNotifications(state.log),
                  id,
                  patch,
                  notificationTimeLimit(state)
                );
                const log = withNotifications(state.log, edited);
                // Mismo gesto que el anterior: se actualiza el último paso.
                if (mergeKey && mergeKey === state.lastMergeKey) {
                  return { log };
                }
                return {
                  ...commit(state, log),
                  lastMergeKey: mergeKey ?? null,
                };
              },
              false,
              "editNotification"
            ),

          moveNotification: (id, offset) =>
            set(
              (state) => {
                const moved = swapWithNeighbor(
                  findNotifications(state.log),
                  id,
                  offset
                );
                if (!moved) return {};
                return {
                  ...commit(state, withNotifications(state.log, moved)),
                  lastMergeKey: null,
                };
              },
              false,
              "moveNotification"
            ),

          startNotificationEditing: (id) =>
            set(
              (state) => {
                const element = findElement(state.log, id);
                return isNotificationElement(element)
                  ? openStickerPanel(element)
                  : {};
              },
              false,
              "startNotificationEditing"
            ),

          stopNotificationEditing: () =>
            set(
              { editingNotificationId: null },
              false,
              "stopNotificationEditing"
            ),

          addWeather: (weather) => {
            const existing = get().log.find(isWeatherElement);
            if (existing) return existing.id;
            const id = createId();
            set(
              (state) => ({
                ...commit(state, [
                  ...state.log,
                  createWeatherElement({
                    ...weather,
                    id,
                    zIndex: getMaxZIndex(state.log) + 1,
                  }),
                ]),
                selectedElementId: id,
              }),
              false,
              "addWeather"
            );
            return id;
          },

          startWeatherEditing: () =>
            set(
              (state) => openStickerPanel(state.log.find(isWeatherElement)),
              false,
              "startWeatherEditing"
            ),

          stopWeatherEditing: () =>
            set({ isEditingWeather: false }, false, "stopWeatherEditing"),

          addTime: (time) => {
            const id = createId();
            set(
              (state) =>
                withAddedElement(
                  state,
                  createTimeElement({
                    ...time,
                    id,
                    zIndex: getMaxZIndex(state.log) + 1,
                  })
                ),
              false,
              "addTime"
            );
            return id;
          },

          addDate: (date) => {
            const id = createId();
            set(
              (state) =>
                withAddedElement(
                  state,
                  createDateElement({
                    ...date,
                    id,
                    zIndex: getMaxZIndex(state.log) + 1,
                  })
                ),
              false,
              "addDate"
            );
            return id;
          },

          startTimeDateEditing: (id) =>
            set(
              (state) => {
                const element = findElement(state.log, id);
                return isTimeDateElement(element)
                  ? openStickerPanel(element)
                  : {};
              },
              false,
              "startTimeDateEditing"
            ),

          stopTimeDateEditing: () =>
            set({ editingTimeDateId: null }, false, "stopTimeDateEditing"),

          addPhotoFrames: (frames) => {
            // Como en `addImages`: sin fotos no hay paso.
            if (frames.length === 0) return [];
            const ids = frames.map(() => createId());
            set(
              (state) => {
                const topZIndex = getMaxZIndex(state.log);
                const elements = frames.map((frame, index) =>
                  createPhotoFrameElement({
                    ...frame,
                    id: ids[index],
                    zIndex: topZIndex + 1 + index,
                  })
                );
                return {
                  ...commit(state, [...state.log, ...elements]),
                  selectedElementId: ids[ids.length - 1],
                };
              },
              false,
              "addPhotoFrames"
            );
            return ids;
          },

          editPhotoFrames: (changes) =>
            set(
              (state) => {
                if (changes.length === 0) return {};
                const patches = new Map(
                  changes.map(({ id, patch }) => [id, patch])
                );
                return commit(
                  state,
                  state.log.map((entry) =>
                    isPhotoFrameElement(entry) && patches.has(entry.id)
                      ? { ...entry, ...patches.get(entry.id) }
                      : entry
                  )
                );
              },
              false,
              "editPhotoFrames"
            ),

          startPhotoFrameEditing: (id) =>
            set(
              (state) => {
                const element = findElement(state.log, id);
                return isPhotoFrameElement(element)
                  ? openStickerPanel(element)
                  : {};
              },
              false,
              "startPhotoFrameEditing"
            ),

          stopPhotoFrameEditing: () =>
            set({ editingPhotoFrameId: null }, false, "stopPhotoFrameEditing"),

          duplicateElement: (id, offset) => {
            const original = findElement(get().log, id);
            if (
              !original ||
              isMusicCardElement(original) ||
              isNotificationElement(original) ||
              isWeatherElement(original)
            ) {
              return null;
            }
            const copyId = createId();
            set(
              (state) => ({
                ...commit(
                  state,
                  limitGooeyText(
                    [
                      ...state.log,
                      {
                        ...original,
                        id: copyId,
                        zIndex: getMaxZIndex(state.log) + 1,
                        x: original.x + offset.x,
                        y: original.y + offset.y,
                      },
                    ],
                    copyId
                  )
                ),
                selectedElementId: copyId,
                ...keepStickerPanelOpen(state, { ...original, id: copyId }),
              }),
              false,
              "duplicateElement"
            );
            return copyId;
          },

          removeElement: (id) =>
            set(
              (state) => {
                if (!hasElement(state.log, id)) return {};
                const log = withoutElement(state.log, id);
                return { ...commit(state, log), ...keepElementUi(log, state) };
              },
              false,
              "removeElement"
            ),

          discardNewText: (id) => {
            const { log, backdrop, audio, past } = get();
            // La versión de antes de crearlo: la última del historial sin él.
            // Mientras se escribía solo pudo cambiar ese texto (su estilo,
            // desde la barra): si todo lo demás sigue igual, se vuelve a ella.
            const createdAt = past.findLastIndex(
              (snapshot) => !hasElement(snapshot.log, id)
            );
            const before = past[createdAt];
            const rest = withoutElement(log, id);
            const isOnlyThisText =
              before !== undefined &&
              before.backdrop === backdrop &&
              before.audio === audio &&
              rest.length === before.log.length &&
              rest.every((entry, index) => entry === before.log[index]);
            if (!isOnlyThisText) {
              get().removeElement(id);
              return;
            }
            // Se vuelve a esa versión sin pasar nada a "rehacer".
            set(
              (state) => ({
                ...before,
                past: state.past.slice(0, createdAt),
                lastMergeKey: null,
                ...keepElementUi(before.log, state),
              }),
              false,
              "discardNewText"
            );
          },

          fillNewText: (id, contentOf) =>
            set(
              (state) => {
                const fill = (snapshot: DocumentSnapshot) => {
                  const version = findElement(snapshot.log, id);
                  if (!version || !isTextElement(version)) return snapshot;
                  return {
                    ...snapshot,
                    log: patchElement(snapshot.log, id, contentOf(version)),
                  };
                };
                return {
                  ...fill(snapshotOf(state)),
                  past: state.past.map(fill),
                  future: state.future.map(fill),
                  lastMergeKey: null,
                };
              },
              false,
              "fillNewText"
            ),

          startTextEditing: (id) =>
            set(
              { editingTextId: id, selectedElementId: id },
              false,
              "startTextEditing"
            ),
          stopTextEditing: () =>
            set({ editingTextId: null }, false, "stopTextEditing"),

          selectElement: (id) =>
            set(
              (state) => {
                const element =
                  id === null ? undefined : findElement(state.log, id);
                return {
                  mode: modeForSelection(state.mode, id),
                  selectedElementId: id,
                  // Elegir una notificación la deja a la vista en el lienzo.
                  shownNotificationId: isNotificationElement(element)
                    ? element.id
                    : state.shownNotificationId,
                  ...keepStickerPanelOpen(state, element),
                };
              },
              false,
              "selectElement"
            ),

          bringElementToFront: (id) =>
            set(
              (state) => moveToStackEdge(state, id, "front"),
              false,
              "bringElementToFront"
            ),

          sendElementToBack: (id) =>
            set(
              (state) => moveToStackEdge(state, id, "back"),
              false,
              "sendElementToBack"
            ),

          setBrushPreset: (presetId) =>
            set(
              ({ brush }) => ({
                brush: {
                  ...brush,
                  presetId,
                  ...(getBrushPreset(presetId).kind === "eraser"
                    ? { lastEraserPresetId: presetId }
                    : { lastDrawPresetId: presetId }),
                },
              }),
              false,
              "setBrushPreset"
            ),
          selectDrawBrush: () =>
            get().setBrushPreset(get().brush.lastDrawPresetId),
          selectEraser: () =>
            get().setBrushPreset(get().brush.lastEraserPresetId),
          setBrushSize: (size) => updateBrush("setBrushSize", { size }),
          setBrushOpacity: (opacity) =>
            updateBrush("setBrushOpacity", { opacity }),
          setBrushStabilizer: (stabilizer) =>
            updateBrush("setBrushStabilizer", { stabilizer }),
          resetBrushSettings: () =>
            updateBrush(
              "resetBrushSettings",
              getBrushPreset(get().brush.presetId).defaults
            ),
          setBrushColor: (color) =>
            set(
              ({ brush }) => ({ brush: { ...brush, color } }),
              false,
              "setBrushColor"
            ),
          setBrushShape: (shape) =>
            set(
              ({ brush }) => ({ brush: { ...brush, shape } }),
              false,
              "setBrushShape"
            ),
        };
      },
      {
        name: "editor",
        enabled: import.meta.env.DEV,
        stateSanitizer: summarizeStateForDevtools,
        features: DEVTOOLS_FEATURES,
      }
    )
  );

/**
 * Crea un store independiente. La app usa uno solo (`editorStore`); los tests
 * crean uno nuevo por caso para empezar siempre desde el estado inicial.
 */
export const createEditorStore = (initialState?: Partial<EditorState>) => {
  const store = createStateStore(initialState);
  // El video del documento se suelta al cambiar de documento.
  watchVideo(store);
  return store;
};

/** Store único de la aplicación. Fuera de React: `editorStore.getState()`. */
export const editorStore = createEditorStore();

/** Hook para leer el store desde componentes con un selector. */
export const useEditorStore = <T>(selector: (state: EditorStore) => T): T =>
  useStore(editorStore, selector);
