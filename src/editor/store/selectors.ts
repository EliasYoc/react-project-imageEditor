import {
  hasBlurredBox,
  isEditorElement,
  isGooeyLimitReached,
  isMusicCardElement,
  isNotificationElement,
  isPhotoFrameElement,
  isStroke,
  isTextElement,
  isTimeDateElement,
  isTimeElement,
  isWeatherElement,
  textAnimationOf,
  type EditorElement,
  type EditorMode,
  type LogEntry,
  type NotificationElement,
  type Photo,
  type StrokeEntry,
  type VideoClip,
  type VideoSource,
} from "../model/types";
import {
  isOnlyInHighlightLayer,
  splitStrokeLayers,
} from "../engine/brushes/layers";
import { isMovingMusicCardStyle } from "../elements/musicCard/musicCardSizes";
import {
  notificationTimeLimit,
  placeAfterLast,
  sortByStart,
} from "../elements/notification/notificationSequence";
import { createNotificationElement } from "../model/factories";
import { isFillAnimated } from "../engine/fill/isFillAnimated";
import { isAtStackEdge, type StackEdge } from "../model/stacking";
import { untouchedVideoClip } from "../model/videoClip";
import type { EditorStore } from "./editorStore";

/**
 * Selector que deriva algo del log y se memoriza por su referencia.
 *
 * Un selector que devuelve un array nuevo en cada llamada haría que el
 * componente se volviera a renderizar sin parar. Con `isEqual`, si el log
 * cambió pero lo derivado es igual, se devuelve lo de antes.
 */
const memoizeByLog = <T>(
  compute: (log: LogEntry[]) => T,
  isEqual?: (previous: T, next: T) => boolean
) => {
  let cachedLog: LogEntry[] | null = null;
  let cached: T | undefined;
  return (state: EditorStore): T => {
    if (state.log !== cachedLog) {
      const next = compute(state.log);
      const isUnchanged = cachedLog !== null && isEqual?.(cached as T, next);
      cachedLog = state.log;
      if (!isUnchanged) cached = next;
    }
    return cached as T;
  };
};

/** Los dos arrays tienen los mismos objetos y en el mismo orden. */
const hasSameItems = <T>(previous: readonly T[], next: readonly T[]) =>
  previous.length === next.length &&
  previous.every((item, index) => item === next[index]);

/**
 * Elementos (texto e imágenes) del documento. Dibujar o deshacer un trazo
 * cambia el log pero no los elementos: entonces devuelve el mismo array, y
 * los textos e imágenes del lienzo no se vuelven a renderizar.
 */
export const selectElements = memoizeByLog<EditorElement[]>(
  (log) => log.filter(isEditorElement),
  hasSameItems
);

/** El elemento de más arriba (null si no hay ninguno). */
export const selectTopElement = (state: EditorStore) =>
  selectElements(state).reduce<EditorElement | null>(
    (top, element) => (top && top.zIndex > element.zIndex ? top : element),
    null
  );

/** Trazos del documento, en el orden en que se pintan. */
export const selectStrokes = memoizeByLog<StrokeEntry[]>((log) =>
  log.filter(isStroke)
);

/**
 * Los trazos repartidos en sus capas: la pintura y la del resaltador, que se
 * multiplica con la foto (ver `splitStrokeLayers`).
 */
export const selectStrokeLayers = memoizeByLog((log) =>
  splitStrokeLayers(log.filter(isStroke))
);

/** Si hay trazos en la capa del resaltador: sin ellos, la capa se oculta. */
export const selectHasHighlightStrokes = (state: EditorStore) =>
  selectStrokeLayers(state).highlight.length > 0;

/**
 * Si el lienzo necesita la capa del resaltador: con el resaltador elegido
 * (así está lista antes del primer trazo) o con trazos suyos en el documento.
 */
export const selectNeedsHighlightLayer = (state: EditorStore) =>
  isOnlyInHighlightLayer({ brush: state.brush.presetId }) ||
  selectHasHighlightStrokes(state);

export const selectSelectedElement = (
  state: EditorStore
): EditorElement | null =>
  selectElements(state).find(
    (element) => element.id === state.selectedElementId
  ) ?? null;

/** El elemento seleccionado ya está delante (o detrás) de todos los demás. */
const isSelectedAtStackEdge = (state: EditorStore, edge: StackEdge) => {
  const selected = selectSelectedElement(state);
  return (
    selected !== null && isAtStackEdge(selectElements(state), selected, edge)
  );
};

/** El elemento seleccionado ya está delante de todos: «Traer al frente» no haría nada. */
export const selectIsSelectedAtFront = (state: EditorStore) =>
  isSelectedAtStackEdge(state, "front");

/** El elemento seleccionado ya está detrás de todos: «Enviar atrás» no haría nada. */
export const selectIsSelectedAtBack = (state: EditorStore) =>
  isSelectedAtStackEdge(state, "back");

/** El texto que se está escribiendo, o null si no se edita ninguno. */
export const selectEditingText = (state: EditorStore) => {
  const element = selectElements(state).find(
    (candidate) => candidate.id === state.editingTextId
  );
  return isTextElement(element) ? element : null;
};

/** El texto seleccionado, o null si no hay selección o es una imagen. */
export const selectSelectedText = (state: EditorStore) => {
  const element = selectSelectedElement(state);
  return isTextElement(element) ? element : null;
};

/** Si ya hay tantos textos con «Fondo líquido» como se permiten en este equipo (`maxGooeyTexts`). */
export const selectIsGooeyLimitReached = (state: EditorStore) =>
  isGooeyLimitReached(state.log);

export const selectHasBlurredBox = (state: EditorStore) =>
  hasBlurredBox(state.log);

/** Ajustes (tamaño, opacidad, estabilización) del preset actual. */
export const selectCurrentBrush = (state: EditorStore) =>
  state.brush.settings[state.brush.presetId];

export const selectBrushPresetId = (state: EditorStore) => state.brush.presetId;

/** El último pincel de dibujo elegido (sigue aunque ahora se borre). */
export const selectLastDrawPresetId = (state: EditorStore) =>
  state.brush.lastDrawPresetId;

export const selectBrushColor = (state: EditorStore) => state.brush.color;

export const selectBrushShape = (state: EditorStore) => state.brush.shape;

export const selectIsEditorOpen = (state: EditorStore) => state.mode !== "home";

export const selectCanUndo = (state: EditorStore) => state.past.length > 0;

/** El video abierto como fondo, o null (foto o lienzo en blanco). */
export const selectVideo = (state: EditorStore) => state.photo.video;

/** En qué sección se abre un documento: con un video, en Reproductor. */
export const startingModeFor = ({ video }: Pick<Photo, "video">): EditorMode =>
  video ? "player" : "draw";

/**
 * Las animaciones del lienzo (GIFs, stickers, manchas) se mueven: el editor
 * está abierto y no se está exportando un video (la exportación pinta sus
 * fotogramas aparte, y el lienzo no debe quitarle tiempo).
 */
export const selectAreAnimationsPlaying = (state: EditorStore) =>
  state.mode !== "home" && state.status !== "exportingVideo";

/**
 * Hay algún GIF, sticker, texto con filtro o animación, tarjeta de la canción,
 * clima u hora «Animado» que se mueve: un lienzo o una foto se pueden exportar
 * como video. En Safari, los GIFs no se mueven. La Polaroid no cuenta: solo se
 * mueve si su título no cabe.
 */
export const selectHasAnimatedElements = (state: EditorStore) =>
  selectElements(state).some((element) =>
    element.whatTask === "image"
      ? element.animation !== "none"
      : element.whatTask === "notification" ||
        (element.whatTask === "text" &&
          (Boolean(element.filter) || textAnimationOf(element) !== null)) ||
        (isMusicCardElement(element) &&
          isMovingMusicCardStyle(element.style)) ||
        ((isWeatherElement(element) || isTimeElement(element)) &&
          element.isAnimated)
  );

/** La tarjeta de la canción, o null si no hay. */
export const selectMusicCard = (state: EditorStore) =>
  selectElements(state).find(isMusicCardElement) ?? null;

/** El sticker de clima, o null si no hay. */
export const selectWeather = (state: EditorStore) =>
  selectElements(state).find(isWeatherElement) ?? null;

/** El sticker de hora o de fecha cuyo panel está abierto, o null. */
export const selectEditingTimeDate = (state: EditorStore) => {
  const element = selectElements(state).find(
    ({ id }) => id === state.editingTimeDateId
  );
  return isTimeDateElement(element) ? element : null;
};

/** La foto con marco cuyo panel está abierto, o null. */
export const selectEditingPhotoFrame = (state: EditorStore) => {
  const element = selectElements(state).find(
    ({ id }) => id === state.editingPhotoFrameId
  );
  return isPhotoFrameElement(element) ? element : null;
};

/** Las notificaciones, en el orden en que salen. */
export const selectNotifications = memoizeByLog<NotificationElement[]>(
  (log) => sortByStart(log.filter(isNotificationElement)),
  hasSameItems
);

/**
 * Hasta qué segundo pueden durar las notificaciones: lo que dura el trozo del
 * video o el del audio (null si no hay ninguno de los dos).
 */
export const selectNotificationTimeLimit = (state: EditorStore) =>
  notificationTimeLimit(state);

/**
 * Se puede poner otra notificación detrás de la última (`addNotification`):
 * no hay 10 y cabe en el video o el audio.
 */
export const selectCanAddNotification = (state: EditorStore) => {
  const notifications = selectNotifications(state);
  const draft = createNotificationElement({
    id: "",
    zIndex: 0,
    previous: notifications.at(-1) ?? null,
    canvasSize: state.canvasSize,
  });
  return (
    placeAfterLast(notifications, draft, notificationTimeLimit(state)) !== null
  );
};

/**
 * La notificación que se ve en una foto o un lienzo con el panel cerrado, y
 * la que sale en la imagen exportada: la que se está editando, la última
 * elegida o, si se quitó, la primera. null sin notificaciones.
 */
export const selectShownNotificationId = (state: EditorStore) => {
  const notifications = selectNotifications(state);
  const preferred = [state.editingNotificationId, state.shownNotificationId];
  return (
    preferred.find((id) =>
      notifications.some((notification) => notification.id === id)
    ) ??
    notifications[0]?.id ??
    null
  );
};

/**
 * Algo del documento se mueve (un GIF, un sticker, una notificación o unas
 * manchas animadas): un lienzo o una foto se pueden exportar como video.
 */
export const selectHasAnimation = (state: EditorStore) =>
  selectHasAnimatedElements(state) || isFillAnimated(state.backdrop.fill);

/** El documento tiene de fondo una foto. */
export const selectHasPhoto = (state: EditorStore) =>
  state.photo.source !== null;

/** El documento tiene de fondo un video. */
export const selectHasVideo = (state: EditorStore) =>
  state.photo.video !== null;

/**
 * El clip de cada video sin tocar: siempre el mismo objeto, para que React no
 * vuelva a pintar por uno nuevo igual.
 */
const untouchedClips = new WeakMap<VideoSource, VideoClip>();
const untouchedClipOf = (video: VideoSource) => {
  const known = untouchedClips.get(video);
  if (known) return known;
  const clip = untouchedVideoClip(video.duration);
  untouchedClips.set(video, clip);
  return clip;
};

/** El trozo del video de fondo y su volumen (null sin video). */
export const selectVideoClip = ({
  photo: { video },
  videoClip,
}: Pick<EditorStore, "photo" | "videoClip">) =>
  video && (videoClip ?? untouchedClipOf(video));

/** El audio del documento (null si no tiene). */
export const selectAudio = (state: EditorStore) => state.audio;

/**
 * Un lienzo o una foto que también se puede exportar como video: algo se
 * mueve (GIFs, stickers, manchas animadas) o tiene audio.
 */
export const selectExportsAsVideo = (state: EditorStore) =>
  selectHasAnimation(state) || state.audio !== null;

/** El documento tiene de fondo una foto o un video (no es un lienzo en blanco). */
export const selectHasBackground = (state: EditorStore) =>
  selectHasPhoto(state) || selectHasVideo(state);

/**
 * Lo que el lienzo pinta de fondo: el `<video>` (su fotograma actual) o la
 * copia de la foto; null en un lienzo en blanco.
 */
export const selectBackgroundImage = (state: EditorStore) =>
  state.photo.video?.element ?? state.photo.preview;

/**
 * Se editó algo: hay dibujo, textos o imágenes, una capa de color, un audio,
 * un video recortado o con otro volumen, o pasos por deshacer o rehacer. Estos también cuentan: tras «Borrar el
 * dibujo» son lo único que permite recuperarlo.
 */
export const selectHasEdits = (state: EditorStore) =>
  state.log.length > 0 ||
  state.backdrop.fill !== null ||
  state.audio !== null ||
  state.videoClip !== null ||
  state.past.length > 0 ||
  state.future.length > 0 ||
  selectCanUndoVideo(state) ||
  selectCanRedoVideo(state);

/**
 * El documento tiene algo que se perdería al empezar otro: una foto, un video
 * o algo editado.
 */
export const selectHasDocumentContent = (state: EditorStore) =>
  selectHasBackground(state) || selectHasEdits(state);
export const selectCanRedo = (state: EditorStore) => state.future.length > 0;

export const selectCanUndoVideo = (state: EditorStore) =>
  state.videoPast.length > 0;

export const selectCanRedoVideo = (state: EditorStore) =>
  state.videoFuture.length > 0;
