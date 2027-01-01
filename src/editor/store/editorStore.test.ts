import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAudioClip, moveClip } from "../model/audioClip";
import { createDefaultTextStyle, createStroke } from "../model/factories";
import {
  MAX_GOOEY_TEXTS,
  isGooeyText,
  type Backdrop,
  type ImageAnimation,
  type StrokeEntry,
  type TextElement,
} from "../model/types";
import {
  MAX_HISTORY,
  createEditorStore,
  type EditorStore,
} from "./editorStore";
import {
  selectBrushColor,
  selectBrushShape,
  selectCanRedo,
  selectCanUndo,
  selectCurrentBrush,
  selectEditingPhotoFrame,
  selectEditingTimeDate,
  selectHasDocumentContent,
  selectHasEdits,
  selectElements,
  selectHasAnimation,
  selectIsSelectedAtBack,
  selectIsSelectedAtFront,
  selectMusicCard,
  selectNotificationTimeLimit,
  selectNotifications,
  selectSelectedElement,
  selectSelectedText,
  selectShownNotificationId,
  selectStrokeLayers,
  selectStrokes,
  selectVideoClip,
  selectWeather,
} from "./selectors";
import { toastTiming } from "../../lib/canvasToast/toastTiming";
import { TOUCH_QUERY } from "../../lib/isTouchDevice";
import { mockMediaQueries } from "../../test/media";
import { createFakeVideoSource, mockObjectUrls } from "../../test/video";

const stroke = (size = 10): StrokeEntry => ({
  ...createStroke({
    brush: "marker",
    settings: { size, opacity: 1, stabilizer: 0 },
    color: { r: 0, g: 0, b: 0, a: 1 },
  }),
  points: [{ x: 0, y: 0, pressure: 0.5 }],
});

const emptyPhoto = {
  source: null,
  preview: null,
  mimeType: null,
  fileName: null,
  file: null,
  video: null,
};

const red: Backdrop = {
  fill: { kind: "color", color: { r: 255, g: 0, b: 0, a: 1 } },
  opacity: 1,
  blend: "source-over",
};

const addText = (x = 0) => state().addText({ x, y: 0 }, 50);
const newImage = (animation: ImageAnimation = "none") => ({
  src: "blob:imagen",
  width: 100,
  height: 50,
  center: { x: 500, y: 400 },
  animation,
});
const addImage = (animation?: ImageAnimation) =>
  state().addImages([newImage(animation)])[0];

let store: ReturnType<typeof createEditorStore>;
const state = () => store.getState();
const sizes = () => selectStrokes(state()).map((entry) => entry.size);

beforeEach(() => {
  store = createEditorStore();
});

// Los tests de un móvil no deben dejar su matchMedia a los demás.
afterEach(() => mockMediaQueries(() => false));

describe("estado inicial y modo", () => {
  it("empieza en la pantalla de inicio, sin historial", () => {
    expect(state().mode).toBe("home");
    expect(state().status).toBe("idle");
    expect(state().log).toEqual([]);
    expect(state().selectedElementId).toBeNull();
    expect(selectCanUndo(state())).toBe(false);
    expect(selectCanRedo(state())).toBe(false);
  });

  it("setMode y setStatus cambian el modo y el estado", () => {
    state().setMode("text");
    state().setStatus("exporting");
    expect(state().mode).toBe("text");
    expect(state().status).toBe("exporting");
  });
});

describe("foto y capa de color", () => {
  it("loadPhoto cambia el tamaño del lienzo y empieza de cero, sin historial ni capa", () => {
    state().addStroke(stroke());
    addText();
    state().setBackdrop(red);
    state().undo();
    state().loadPhoto({
      ...emptyPhoto,
      mimeType: "image/jpeg",
      size: { width: 800, height: 600 },
    });
    expect(state().canvasSize).toEqual({ width: 800, height: 600 });
    expect(state().photo.mimeType).toBe("image/jpeg");
    expect(state().log).toEqual([]);
    expect(state().backdrop.fill).toBeNull();
    expect(state().selectedElementId).toBeNull();
    expect(selectCanUndo(state())).toBe(false);
    expect(selectCanRedo(state())).toBe(false);
  });

  it("cada documento tiene su id, que solo cambia al empezar otro", () => {
    expect(state().documentId).toBeNull();
    state().newDocument({ width: 100, height: 100 });
    const first = state().documentId;
    expect(first).not.toBeNull();

    state().addStroke(stroke());
    state().resetDrawing();
    expect(state().documentId).toBe(first);

    state().loadPhoto({ ...emptyPhoto, size: { width: 10, height: 10 } });
    expect(state().documentId).not.toBe(first);
  });

  it("newDocument empieza un lienzo en blanco del tamaño pedido, sin foto ni historial", () => {
    state().loadPhoto({
      source: document.createElement("canvas"),
      preview: null,
      mimeType: "image/jpeg",
      fileName: "playa",
      file: null,
      video: null,
      size: { width: 800, height: 600 },
    });
    state().addStroke(stroke());
    state().setBackdrop(red);
    state().newDocument({ width: 1920, height: 1080 });

    expect(state().canvasSize).toEqual({ width: 1920, height: 1080 });
    expect(state().photo).toEqual(emptyPhoto);
    expect(state().log).toEqual([]);
    expect(state().backdrop.fill).toBeNull();
    expect(state().mode).toBe("draw");
    expect(selectCanUndo(state())).toBe(false);
  });

  it("hay contenido que perder con dibujo, foto o capa de color", () => {
    expect(selectHasDocumentContent(state())).toBe(false);
    state().setBackdrop(red);
    expect(selectHasDocumentContent(state())).toBe(true);
    state().newDocument({ width: 100, height: 100 });
    expect(selectHasDocumentContent(state())).toBe(false);
    state().addStroke(stroke());
    expect(selectHasDocumentContent(state())).toBe(true);
    state().loadPhoto({
      source: document.createElement("canvas"),
      preview: null,
      mimeType: "image/png",
      fileName: null,
      file: null,
      video: null,
      size: { width: 10, height: 10 },
    });
    expect(selectHasDocumentContent(state())).toBe(true);
  });

  it("un lienzo vacío con pasos por deshacer o rehacer tiene contenido que perder", () => {
    state().newDocument({ width: 100, height: 100 });
    state().addStroke(stroke());
    state().clearLog();
    expect(selectHasDocumentContent(state())).toBe(true);
    state().undo();
    state().undo(); // solo queda algo en `future`
    expect(state().log).toEqual([]);
    expect(selectHasDocumentContent(state())).toBe(true);
    state().resetDrawing();
    expect(selectHasDocumentContent(state())).toBe(false);
  });

  it("setBackdrop conserva el dibujo y se puede deshacer y rehacer", () => {
    state().addStroke(stroke());
    state().setBackdrop(red);
    expect(state().backdrop).toEqual(red);
    expect(state().log).toHaveLength(1);

    state().undo();
    expect(state().backdrop.fill).toBeNull();
    expect(state().log).toHaveLength(1);
    state().redo();
    expect(state().backdrop).toEqual(red);
  });

  it("deshacer un trazo no cambia la capa de color que se puso antes", () => {
    state().setBackdrop(red);
    state().addStroke(stroke());
    state().undo();
    expect(state().backdrop).toEqual(red);
    expect(state().log).toHaveLength(0);
  });

  it("cambios seguidos con la misma clave (p. ej. arrastrar una parada) son un solo paso", () => {
    const pastBefore = state().past.length;
    for (const opacity of [0.9, 0.7, 0.5]) {
      state().setBackdrop({ ...red, opacity }, "opacity");
    }
    expect(state().past).toHaveLength(pastBefore + 1);
    expect(state().backdrop.opacity).toBe(0.5);
    state().undo();
    expect(state().backdrop.fill).toBeNull();
  });
});

const song = createAudioClip({
  file: new File([""], "cancion.mp3", { type: "audio/mpeg" }),
  title: "cancion",
  artist: null,
  cover: null,
  duration: 222,
});

describe("audio", () => {
  it("setAudio pone y quita el audio, y se puede deshacer y rehacer", () => {
    state().setAudio(song);
    expect(state().audio).toBe(song);
    expect(selectHasDocumentContent(state())).toBe(true);

    state().setAudio(null);
    expect(state().audio).toBeNull();
    state().undo();
    expect(state().audio).toBe(song);
    state().undo();
    expect(state().audio).toBeNull();
    state().redo();
    expect(state().audio).toBe(song);
  });

  it("deshacer un trazo no cambia el audio que se puso antes", () => {
    state().setAudio(song);
    state().addStroke(stroke());
    state().undo();
    expect(state().audio).toBe(song);
    expect(state().log).toHaveLength(0);
  });

  it("arrastrar el trozo es un solo paso hasta que termina el gesto", () => {
    state().setAudio(song);
    const pastBefore = state().past.length;
    for (const start of [10, 20, 42]) {
      state().setAudio(moveClip(song, start), "audio-start");
    }
    expect(state().past).toHaveLength(pastBefore + 1);
    expect(state().audio?.start).toBe(42);

    state().endMerge();
    state().setAudio(moveClip(song, 50), "audio-start");
    expect(state().past).toHaveLength(pastBefore + 2);
    state().undo();
    expect(state().audio?.start).toBe(42);
    state().undo();
    expect(state().audio?.start).toBe(0);
  });

  it("completeAudio cambia el audio en su paso, sin crear otro, y respeta lo que el usuario ya movió", () => {
    state().setAudio(song);
    const loudest = moveClip(song, 42);
    state().completeAudio(song, loudest);
    expect(state().audio).toBe(loudest);
    state().undo();
    expect(state().audio).toBeNull();
    state().redo();
    expect(state().audio).toBe(loudest);

    // Si ya lo movió, lo suyo se queda; el paso de antes sí se completa.
    state().setAudio(song);
    const moved = moveClip(song, 10);
    state().setAudio(moved);
    state().completeAudio(song, loudest);
    expect(state().audio).toBe(moved);
    state().undo();
    expect(state().audio).toBe(loudest);
  });

  it("addAudioWaveform pone la onda en cada trozo de ese archivo, en todo el historial y sin crear un paso", () => {
    const waveform = {
      peaks: new Float32Array([0.2, 0.9]),
      bandLevels: new Uint8Array([10, 20, 30, 40]),
    };
    const other = createAudioClip({
      ...song,
      file: new File([""], "otra.mp3"),
    });
    state().setAudio(other);
    state().setAudio(song);
    const moved = moveClip(song, 10);
    state().setAudio(moved);
    state().setAudio(song);
    state().undo();

    state().addAudioWaveform(song.file, waveform);
    expect(state().audio).toEqual({ ...moved, ...waveform });
    expect(state().future).toHaveLength(1);
    state().redo();
    const withWaveform = state().audio;
    expect(withWaveform).toEqual({ ...song, ...waveform });
    // El mismo audio en dos pasos sigue siendo uno solo.
    state().undo();
    state().undo();
    expect(state().audio).toBe(withWaveform);
    // El audio de otro archivo no cambia.
    state().undo();
    expect(state().audio).toBe(other);
  });

  describe("tarjeta de la canción", () => {
    const card = {
      style: "pill" as const,
      center: { x: 500, y: 300 },
      scale: 2,
    };
    /** El centro de la tarjeta: el de su caja girada. */
    const cardCenter = () => {
      const node = selectMusicCard(state())!;
      const sizes = { pill: [262, 68], vinyl: [230, 204] } as const;
      const [width, height] = sizes[node.style as keyof typeof sizes];
      const angle = (node.rotation * Math.PI) / 180;
      const [halfWidth, halfHeight] = [
        (width * node.scale) / 2,
        (height * node.scale) / 2,
      ];
      return {
        x: node.x + halfWidth * Math.cos(angle) - halfHeight * Math.sin(angle),
        y: node.y + halfWidth * Math.sin(angle) + halfHeight * Math.cos(angle),
      };
    };

    it("solo hay una, solo con audio, y no se duplica", () => {
      expect(state().addMusicCard(card)).toBeNull();
      state().setAudio(song);
      const id = state().addMusicCard(card);
      expect(state().selectedElementId).toBe(id);
      expect(state().addMusicCard({ ...card, style: "wave" })).toBe(id);
      expect(state().duplicateElement(id!, { x: 10, y: 10 })).toBeNull();
      expect(selectElements(state())).toHaveLength(1);
      expect(selectMusicCard(state())).toMatchObject({
        style: "pill",
        tone: "cover",
      });
      expect(cardCenter().x).toBeCloseTo(500);
      expect(cardCenter().y).toBeCloseTo(300);
    });

    it("elegirla con el panel de otro sticker abierto abre Audio, y con Audio abierto, elegir otro abre el suyo", () => {
      state().setAudio(song);
      const cardId = state().addMusicCard(card)!;
      const weatherId = state().addWeather({
        center: { x: 500, y: 900 },
        scale: 1,
        unit: "C",
      });
      state().selectElement(cardId);
      expect(state().isEditingAudio).toBe(false);

      state().startWeatherEditing();
      state().selectElement(cardId);
      expect(state().isEditingAudio).toBe(true);
      state().stopWeatherEditing(); // lo hace el `Panel`: solo deja uno
      state().selectElement(weatherId);
      expect(state().isEditingWeather).toBe(true);
    });

    it("cambiar de estilo no mueve su centro, aunque esté girada, y se puede deshacer", () => {
      state().setAudio(song);
      const id = state().addMusicCard(card)!;
      state().editElement(id, { rotation: 30 });
      const before = cardCenter();
      state().setMusicCardStyle("vinyl");
      expect(selectMusicCard(state())?.style).toBe("vinyl");
      expect(cardCenter().x).toBeCloseTo(before.x);
      expect(cardCenter().y).toBeCloseTo(before.y);
      state().undo();
      expect(selectMusicCard(state())?.style).toBe("pill");
    });

    it("quitar el audio la quita en el mismo paso; quitarla deja el audio", () => {
      state().setAudio(song);
      const id = state().addMusicCard(card)!;
      state().setAudio(null);
      expect(selectMusicCard(state())).toBeNull();
      expect(state().selectedElementId).toBeNull();
      state().undo();
      expect(state().audio).toBe(song);
      expect(selectMusicCard(state())?.id).toBe(id);

      state().removeElement(id);
      expect(state().audio).toBe(song);
    });
  });

  it("una foto nueva, un lienzo nuevo y «Borrar todo» quitan el audio; «Borrar el dibujo», no", () => {
    state().setAudio(song);
    state().addStroke(stroke());
    state().clearLog();
    expect(state().audio).toBe(song);

    state().resetDrawing();
    expect(state().audio).toBeNull();

    state().setAudio(song);
    state().newDocument({ width: 100, height: 100 });
    expect(state().audio).toBeNull();

    state().setAudio(song);
    state().loadPhoto({ ...emptyPhoto, size: { width: 10, height: 10 } });
    expect(state().audio).toBeNull();
  });
});

describe("trozo del video", () => {
  const trimmed = { start: 2, length: 5, volume: 1 };
  const openVideo = () =>
    state().loadPhoto({
      ...emptyPhoto,
      video: createFakeVideoSource({ duration: 10 }),
      size: { width: 640, height: 360 },
    });

  beforeEach(() => {
    mockObjectUrls();
    openVideo();
  });

  it("sin tocar es el video entero, y no cuenta como edición", () => {
    expect(selectVideoClip(state())).toEqual({
      start: 0,
      length: 10,
      volume: 1,
    });
    // El mismo objeto: si no, React volvería a pintar sin fin.
    expect(selectVideoClip(state())).toBe(selectVideoClip(state()));
    expect(selectHasEdits(state())).toBe(false);
  });

  it("tiene su propio historial: deshacer en el dibujo no lo cambia, ni al revés", () => {
    for (const start of [1, 2, 3]) {
      state().setVideoClip({ start, length: 5, volume: 1 }, "video-start");
    }
    // Un gesto es un solo paso.
    expect(state().videoPast).toEqual([{ videoClip: null, audio: null }]);
    expect(state().past).toHaveLength(0);
    expect(selectHasEdits(state())).toBe(true);

    state().addStroke(stroke());
    state().undo();
    expect(state().videoClip?.start).toBe(3);

    state().redo();
    state().undoVideo();
    expect(state().videoClip).toBeNull();
    expect(state().log).toHaveLength(1);
    // Aún se puede rehacer: cuenta como algo que se perdería.
    state().undo();
    expect(selectHasEdits(state())).toBe(true);
    state().redoVideo();
    expect(state().videoClip?.start).toBe(3);
    expect(state().log).toHaveLength(0);

    // Un cambio nuevo ya no deja rehacer el del video, y el del dibujo sí.
    state().undoVideo();
    state().setVideoClip(trimmed);
    state().redoVideo();
    expect(state().videoClip).toBe(trimmed);
    state().redo();
    expect(state().log).toHaveLength(1);
  });

  it("volver a ponerlo como está no es un paso", () => {
    state().setVideoClip({ start: 0, length: 10, volume: 1 });
    expect(state().videoPast).toHaveLength(0);
    state().setVideoClip(trimmed);
    state().setVideoClip({ ...trimmed });
    expect(state().videoPast).toHaveLength(1);
  });

  it("cambiar el fondo o borrar el dibujo desde Reproductor no cambia de sección", () => {
    state().addStroke(stroke());
    state().setMode("player");
    state().setBackdrop({ ...state().backdrop, opacity: 0.5 });
    state().clearLog();
    expect(state().mode).toBe("player");
    expect(state().videoPast).toHaveLength(0);
  });

  it("devolverlo a como estaba es no tener trozo; bajar solo el volumen, no", () => {
    state().setVideoClip(trimmed);
    // Un arrastre no siempre da justo la duración.
    state().setVideoClip({ start: 0, length: 9.9999, volume: 1 });
    expect(state().videoClip).toBeNull();
    state().setVideoClip({ start: 0, length: 10, volume: 0.5 });
    expect(state().videoClip?.volume).toBe(0.5);
  });

  it("las notificaciones caben en el trozo, no en el video entero", () => {
    expect(selectNotificationTimeLimit(state())).toBe(10);
    state().setVideoClip(trimmed);
    expect(selectNotificationTimeLimit(state())).toBe(5);
  });

  it("«Borrar todo» y otro documento lo quitan; «Borrar el dibujo», no", () => {
    state().setVideoClip(trimmed);
    state().addStroke(stroke());
    state().clearLog();
    expect(state().videoClip).toBe(trimmed);
    state().resetDrawing();
    expect(state().videoClip).toBeNull();
    expect(selectHasEdits(state())).toBe(false);

    state().setVideoClip(trimmed);
    openVideo();
    expect(state().videoClip).toBeNull();
    expect(state().videoPast).toHaveLength(0);
  });

  it("el audio va en el historial del video: deshacer en el dibujo no lo cambia", () => {
    state().addStroke(stroke());
    state().setAudio(song);
    state().setVideoClip(trimmed);
    expect(state().past).toHaveLength(1);

    state().undo();
    expect(state().audio).toBe(song);
    state().redo();
    expect(state().audio).toBe(song);

    state().undoVideo();
    expect(state()).toMatchObject({ audio: song, videoClip: null });
    state().undoVideo();
    expect(state().audio).toBeNull();
    expect(state().log).toHaveLength(1);
    state().redoVideo();
    expect(state().audio).toBe(song);

    // La onda llega también a los pasos del video.
    state().setAudio(null);
    const loudest = moveClip(song, 42);
    state().completeAudio(song, loudest);
    state().undoVideo();
    expect(state().audio).toBe(loudest);
  });

  it("al quitar el audio, la tarjeta de la canción se queda sin seleccionar y vuelve con él", () => {
    state().setAudio(song);
    const id = state().addMusicCard({
      style: "pill",
      center: { x: 100, y: 100 },
      scale: 1,
    });
    state().setMode("text");
    state().setAudio(null);
    expect(state()).toMatchObject({ selectedElementId: null, mode: "draw" });

    state().undoVideo();
    expect(state().audio).toBe(song);
    expect(selectMusicCard(state())?.id).toBe(id);
  });

  it("sin video no hace nada", () => {
    state().newDocument({ width: 100, height: 100 });
    state().setVideoClip(trimmed);
    expect(state().videoClip).toBeNull();
    expect(selectVideoClip(state())).toBeNull();
    expect(state().videoPast).toHaveLength(0);
  });
});

describe("historial", () => {
  it("addStroke agrega trazos en orden", () => {
    state().addStroke(stroke(1));
    state().addStroke(stroke(2));
    expect(sizes()).toEqual([1, 2]);
  });

  it("fillCanvas rellena con el pincel actual (color y opacidad) y se puede deshacer", () => {
    const red = { r: 200, g: 10, b: 10, a: 1 };
    state().setBrushPreset("marker");
    state().setBrushOpacity(0.4);
    state().setBrushColor(red);
    state().fillCanvas();
    expect(selectStrokes(state())).toEqual([
      expect.objectContaining({
        isFill: true,
        brush: "marker",
        opacity: 0.4,
        color: red,
        points: [],
      }),
    ]);
    state().undo();
    expect(selectStrokes(state())).toEqual([]);
  });

  it("fillCanvas no hace nada con «Mezclar con agua» (no pone color)", () => {
    state().setBrushPreset("wetBlender");
    state().fillCanvas();
    expect(selectStrokes(state())).toEqual([]);
    expect(state().past).toEqual([]);
  });

  it("undo quita el último cambio y no falla con el historial vacío", () => {
    state().undo();
    state().addStroke(stroke(1));
    state().addStroke(stroke(2));
    state().undo();
    expect(sizes()).toEqual([1]);
  });

  it("redo vuelve a aplicar lo deshecho, en orden", () => {
    state().addStroke(stroke(1));
    state().addStroke(stroke(2));
    state().addStroke(stroke(3));
    state().undo();
    state().undo();
    expect(sizes()).toEqual([1]);
    state().redo();
    expect(sizes()).toEqual([1, 2]);
    state().redo();
    state().redo(); // no queda nada que rehacer: no hace nada
    expect(sizes()).toEqual([1, 2, 3]);
  });

  it("un cambio nuevo después de deshacer ya no permite rehacer", () => {
    state().addStroke(stroke(1));
    state().undo();
    expect(selectCanRedo(state())).toBe(true);
    state().addStroke(stroke(2));
    expect(selectCanRedo(state())).toBe(false);
    expect(sizes()).toEqual([2]);
  });

  it("undo de un elemento seleccionado limpia la selección", () => {
    state().addStroke(stroke());
    addText();
    state().undo();
    expect(state().selectedElementId).toBeNull();
    expect(state().log).toHaveLength(1);
  });

  it("clearLog borra todo y se puede deshacer", () => {
    addText();
    state().addStroke(stroke());
    const before = state().log;
    state().clearLog();
    expect(state().log).toEqual([]);
    expect(state().selectedElementId).toBeNull();

    state().undo();
    expect(state().log).toEqual(before);
  });

  it("resetDrawing borra el dibujo y el color, vacía el historial y no se puede deshacer", () => {
    addText();
    state().addStroke(stroke());
    state().setBackdrop(red);
    state().undo(); // también hay algo en `future`
    state().resetDrawing();

    expect(state().log).toEqual([]);
    expect(state().backdrop.fill).toBeNull();
    expect(state().selectedElementId).toBeNull();
    expect(selectCanUndo(state())).toBe(false);
    expect(state().future).toEqual([]);
    state().undo();
    expect(state().log).toEqual([]);
    expect(state().backdrop.fill).toBeNull();
  });

  it("resetDrawing no toca la foto ni el tamaño del lienzo", () => {
    const photo = { ...state().photo, fileName: "foto" };
    store.setState({ photo, canvasSize: { width: 300, height: 200 } });
    state().addStroke(stroke());
    state().resetDrawing();
    expect(state().photo).toEqual(photo);
    expect(state().canvasSize).toEqual({ width: 300, height: 200 });
  });

  it("clearLog sin nada que borrar no crea un paso del historial", () => {
    state().clearLog();
    expect(selectCanUndo(state())).toBe(false);
  });

  it("deshacer restaura la versión exacta: también se deshace mover un texto", () => {
    const id = addText();
    state().editElement(id, { text: "Hola" });
    state().editElement(id, { x: 300, y: 200 });

    state().undo(); // vuelve a su sitio, con el texto escrito
    expect(selectSelectedText(state())).toMatchObject({
      x: 0,
      y: 0,
      text: "Hola",
    });

    state().undo(); // vuelve a estar vacío
    expect(selectSelectedText(state())).toMatchObject({ text: "" });

    state().redo();
    state().redo();
    expect(selectSelectedText(state())).toMatchObject({ x: 300, text: "Hola" });
  });

  it(`guarda como máximo ${MAX_HISTORY} pasos`, () => {
    for (let i = 0; i < MAX_HISTORY + 5; i++) state().addStroke(stroke(i));
    expect(state().past).toHaveLength(MAX_HISTORY);
  });
});

describe("elementos", () => {
  it("addText crea un texto vacío con el estilo por defecto, donde se pide, y lo selecciona", () => {
    const id = state().addText({ x: 120, y: 80 }, 64);
    expect(selectSelectedText(state())).toMatchObject({
      id,
      whatTask: "text",
      text: "",
      x: 120,
      y: 80,
      fontSize: 64,
      rotation: 0,
      scale: 1,
      width: null,
      ...createDefaultTextStyle(),
    });
    expect(state().selectedElementId).toBe(id);
  });

  it.each([
    { device: "un ordenador", isTouch: false, limit: MAX_GOOEY_TEXTS.desktop },
    { device: "un móvil", isTouch: true, limit: MAX_GOOEY_TEXTS.touch },
  ])(
    "en $device, como mucho $limit textos tienen «Fondo líquido»: ni un texto nuevo, ni una copia, ni volver a poner la caja lo pasan",
    ({ isTouch, limit }) => {
      mockMediaQueries((query) => isTouch && query === TOUCH_QUERY);
      const gooeyCount = () => state().log.filter(isGooeyText).length;
      const { background } = createDefaultTextStyle();
      const gooey = { ...background, isEnabled: true, isGooey: true };
      const addGooeyText = () =>
        state().addText({ x: 0, y: 0 }, 50, { background: gooey });
      for (let index = 0; index < limit; index++) addGooeyText();
      expect(gooeyCount()).toBe(limit);

      // Con el máximo, el texto nuevo sale sin él.
      const extra = addGooeyText();
      expect(gooeyCount()).toBe(limit);
      state().editElement(extra, { background: gooey });
      expect(gooeyCount()).toBe(limit);

      // La copia de un texto con el efecto sale sin él.
      const [first] = state().log.filter(isGooeyText);
      state().duplicateElement(first.id, { x: 10, y: 10 });
      expect(gooeyCount()).toBe(limit);

      // Sin caja no cuenta: deja sitio, pero si otro lo ocupa, volver a poner
      // la caja no lo devuelve.
      state().editElement(first.id, {
        background: { ...gooey, isEnabled: false },
      });
      state().editElement(extra, { background: gooey });
      expect(gooeyCount()).toBe(limit);
      state().editElement(first.id, { background: gooey });
      expect(gooeyCount()).toBe(limit);
      expect(
        isGooeyText(state().log.find((entry) => entry.id === first.id))
      ).toBe(false);
    }
  );

  it("addImages centra la imagen en el punto pedido y queda por encima", () => {
    addText();
    addImage();
    const [first, second] = selectElements(state());
    expect(second.zIndex).toBeGreaterThan(first.zIndex);
    expect(second).toMatchObject({
      whatTask: "image",
      src: "blob:imagen",
      x: 450,
      y: 375,
      width: 100,
      height: 50,
      animation: "none",
    });
  });

  it("addImages guarda cómo se mueve la imagen (un GIF, un sticker)", () => {
    addImage("lottie");
    expect(selectElements(state())[0]).toMatchObject({ animation: "lottie" });
  });

  it("addImages inserta varias en orden y en un solo paso; selecciona la última y deshacer las quita todas", () => {
    const textId = addText();
    const pastLength = state().past.length;
    const ids = state().addImages([
      newImage(),
      { ...newImage("frames"), center: { x: 520, y: 420 } },
      { ...newImage("lottie"), center: { x: 540, y: 440 } },
    ]);

    expect(state().past).toHaveLength(pastLength + 1);
    const [text, ...images] = selectElements(state());
    expect(images.map((image) => image.id)).toEqual(ids);
    expect(images.map((image) => image.zIndex)).toEqual([
      text.zIndex + 1,
      text.zIndex + 2,
      text.zIndex + 3,
    ]);
    expect(images.map(({ x, y }) => ({ x, y }))).toEqual([
      { x: 450, y: 375 },
      { x: 470, y: 395 },
      { x: 490, y: 415 },
    ]);
    expect(state().selectedElementId).toBe(ids[2]);

    state().undo();
    expect(selectElements(state()).map((element) => element.id)).toEqual([
      textId,
    ]);
  });

  it("addImages sin imágenes no crea un paso del historial", () => {
    addText();
    const before = state();
    expect(state().addImages([])).toEqual([]);
    expect(state()).toBe(before);
  });

  it("editElement cambia solo ese elemento, sin mutar el anterior, y crea un paso", () => {
    const a = addText();
    const b = addText();
    const before = state().log;
    const pastLength = state().past.length;
    state().editElement(a, { fontWeight: 900, text: "Hola" });

    expect(state().past).toHaveLength(pastLength + 1);
    expect(before[0]).toMatchObject({ fontWeight: 500, text: "" });
    const [textA, textB] = selectElements(state()) as TextElement[];
    expect(textA).toMatchObject({ id: a, fontWeight: 900, text: "Hola" });
    expect(textB).toBe(before[1]);
    expect(textB.id).toBe(b);
  });

  it("cambios seguidos con la misma clave se juntan en un solo paso", () => {
    const id = addText();
    const pastLength = state().past.length;
    for (const fontSize of [60, 70, 80]) {
      state().editElement(id, { fontSize }, `fontSize:${id}`);
    }
    expect(state().past).toHaveLength(pastLength + 1);

    // Otro cambio distinto cierra el grupo: el siguiente tamaño es otro paso.
    state().editElement(id, { fontWeight: 900 });
    state().editElement(id, { fontSize: 90 }, `fontSize:${id}`);
    expect(state().past).toHaveLength(pastLength + 3);

    state().undo();
    state().undo();
    state().undo();
    expect(selectSelectedText(state())?.fontSize).toBe(50);
  });

  it("removeElement lo quita, limpia la selección y se puede deshacer", () => {
    const id = addText();
    state().removeElement(id);
    expect(selectElements(state())).toHaveLength(0);
    expect(state().selectedElementId).toBeNull();
    state().undo();
    expect(selectElements(state())[0].id).toBe(id);
  });

  it("duplicateElement copia el elemento movido, encima de todos y seleccionado; deshacer lo quita", () => {
    const id = addText();
    state().editElement(id, { text: "Hola", rotation: 30, scale: 2 });
    addImage();
    const copyId = state().duplicateElement(id, { x: 10, y: 20 });

    const elements = selectElements(state());
    const original = elements.find((element) => element.id === id);
    const copy = elements.find((element) => element.id === copyId);
    expect(copy).toEqual({
      ...original,
      id: copyId,
      x: (original?.x ?? 0) + 10,
      y: (original?.y ?? 0) + 20,
      zIndex: Math.max(...elements.map((element) => element.zIndex)),
    });
    expect(copy?.zIndex).toBeGreaterThan(
      Math.max(
        ...elements
          .filter((element) => element.id !== copyId)
          .map((element) => element.zIndex)
      )
    );
    expect(state().selectedElementId).toBe(copyId);

    state().undo();
    expect(selectElements(state())).toHaveLength(2);
    expect(state().selectedElementId).toBeNull();
  });

  it("duplicateElement no hace nada si el elemento no existe", () => {
    const pastLength = state().past.length;
    expect(state().duplicateElement("no-existe", { x: 10, y: 10 })).toBeNull();
    expect(state().past).toHaveLength(pastLength);
  });

  it("discardNewText quita un texto recién creado sin dejar rastro en el historial", () => {
    state().addStroke(stroke());
    const pastLength = state().past.length;
    const id = addText();
    state().startTextEditing(id);
    state().stopTextEditing();
    state().discardNewText(id);

    expect(selectElements(state())).toHaveLength(0);
    expect(state().past).toHaveLength(pastLength);
    expect(selectCanRedo(state())).toBe(false);
  });

  it("discardNewText tampoco deja rastro si se le cambió el estilo mientras se escribía", () => {
    state().addStroke(stroke());
    const { log, past } = state();
    const id = addText();
    state().startTextEditing(id);
    state().editElement(id, { align: "left" });
    state().editElement(id, { fontWeight: 700 });
    state().stopTextEditing();
    state().discardNewText(id);

    expect(state().log).toBe(log);
    expect(state().past).toEqual(past);
    expect(selectCanRedo(state())).toBe(false);
  });

  it("discardNewText, si mientras tanto cambió otra cosa, quita el texto en un paso que se puede deshacer", () => {
    const id = addText();
    state().addStroke(stroke());
    state().discardNewText(id);

    expect(selectElements(state())).toHaveLength(0);
    expect(state().log).toHaveLength(1);
    state().undo();
    expect(selectElements(state())).toHaveLength(1);
  });

  it("startTextEditing selecciona el texto y deshacerlo termina la edición", () => {
    const id = addText();
    state().startTextEditing(id);
    expect(state()).toMatchObject({ editingTextId: id, selectedElementId: id });
    state().undo();
    expect(state()).toMatchObject({
      editingTextId: null,
      selectedElementId: null,
    });
  });

  it("selectElement no cambia el orden y null deselecciona", () => {
    const a = addText();
    addText();
    const logBefore = state().log;
    state().selectElement(a);

    expect(state().selectedElementId).toBe(a);
    expect(state().log).toBe(logBefore);

    state().selectElement(null);
    expect(selectSelectedElement(state())).toBeNull();
  });

  it("sendElementToBack lo pone detrás de todos en un paso; Deshacer lo devuelve", () => {
    const a = addText();
    const b = addText();
    const c = addText();
    const order = () =>
      [...selectElements(state())]
        .sort((first, second) => first.zIndex - second.zIndex)
        .map((element) => element.id);

    state().sendElementToBack(c);
    expect(order()).toEqual([c, a, b]);
    state().undo();
    expect(order()).toEqual([a, b, c]);

    state().bringElementToFront(a);
    expect(order()).toEqual([b, c, a]);
  });

  it("enviar atrás el que ya está detrás (o traer al frente el de delante) no crea un paso", () => {
    const a = addText();
    const b = addText();
    const steps = state().past.length;

    state().sendElementToBack(a);
    state().bringElementToFront(b);
    expect(state().past).toHaveLength(steps);
  });

  it("selectIsSelectedAtFront y selectIsSelectedAtBack dicen si ya está en un extremo", () => {
    const a = addText();
    state().selectElement(a);
    // Solo: está delante y detrás a la vez.
    expect(selectIsSelectedAtFront(state())).toBe(true);
    expect(selectIsSelectedAtBack(state())).toBe(true);

    addText();
    state().selectElement(a);
    expect(selectIsSelectedAtFront(state())).toBe(false);
    expect(selectIsSelectedAtBack(state())).toBe(true);
  });
});

describe("modo Texto sin selección", () => {
  beforeEach(() => state().setMode("text"));

  it("quitar la selección pasa a Dibujar; elegir otro elemento sigue en Texto", () => {
    const a = addText();
    const b = addText();
    state().selectElement(a);
    expect(state().mode).toBe("text");

    state().selectElement(b);
    expect(state().mode).toBe("text");

    state().selectElement(null);
    expect(state().mode).toBe("draw");
  });

  it("en Dibujar, quitar la selección no cambia el modo", () => {
    state().setMode("draw");
    state().selectElement(null);
    expect(state().mode).toBe("draw");
  });

  it("eliminar el elemento seleccionado pasa a Dibujar; eliminar otro, no", () => {
    const a = addText();
    const b = addText();
    state().removeElement(a);
    expect(state().selectedElementId).toBe(b);
    expect(state().mode).toBe("text");

    state().removeElement(b);
    expect(state().mode).toBe("draw");
  });

  it("deshacer el texto seleccionado (desaparece) pasa a Dibujar", () => {
    addText();
    state().undo();
    expect(state().selectedElementId).toBeNull();
    expect(state().mode).toBe("draw");
  });

  it("borrar el dibujo o borrar todo pasa a Dibujar", () => {
    addText();
    state().clearLog();
    expect(state().mode).toBe("draw");

    state().setMode("text");
    addText();
    state().resetDrawing();
    expect(state().mode).toBe("draw");
  });
});

describe("pinceles", () => {
  it("empieza con la Pluma y cada preset recuerda sus propios ajustes", () => {
    expect(state().brush.presetId).toBe("pen");
    state().setBrushSize(7);
    state().setBrushOpacity(0.5);
    state().setBrushStabilizer(0.8);

    state().setBrushPreset("chalk");
    expect(selectCurrentBrush(state()).size).toBe(40); // el de la Tiza

    state().setBrushPreset("pen");
    expect(selectCurrentBrush(state())).toEqual({
      size: 7,
      opacity: 0.5,
      stabilizer: 0.8,
    });
  });

  it("el color es el mismo para todos los pinceles", () => {
    state().setBrushColor({ r: 1, g: 2, b: 3, a: 1 });
    state().setBrushPreset("pencil");
    expect(selectBrushColor(state())).toEqual({ r: 1, g: 2, b: 3, a: 1 });
  });

  it("recuerda el último pincel y el último borrador para alternar entre ambos", () => {
    state().setBrushPreset("pencil");
    state().setBrushPreset("eraserSoft");
    state().selectDrawBrush();
    expect(state().brush.presetId).toBe("pencil");
    state().selectEraser();
    expect(state().brush.presetId).toBe("eraserSoft");
  });

  it("createStroke copia el pincel: cambiarlo después no altera el trazo", () => {
    const color = { r: 1, g: 2, b: 3, a: 1 };
    const created = createStroke({
      brush: "spray",
      settings: { size: 20, opacity: 0.6, stabilizer: 0 },
      color,
      hasPressure: true,
    });
    color.r = 200;
    expect(created).toMatchObject({
      whatTask: "stroke",
      brush: "spray",
      size: 20,
      opacity: 0.6,
      hasPressure: true,
      color: { r: 1 },
      points: [],
    });
    expect(created.id).toEqual(expect.any(String));
    expect(created.seed).toEqual(expect.any(Number));
  });

  it("la figura del pincel de formas empieza en círculos y se puede cambiar", () => {
    expect(selectBrushShape(state())).toBe("circle");
    state().setBrushShape("star");
    expect(selectBrushShape(state())).toBe("star");
    // Es del pincel de formas: cambiar de pincel no la pierde.
    state().setBrushPreset("pen");
    state().setBrushPreset("shapes");
    expect(selectBrushShape(state())).toBe("star");
  });

  it("createStroke guarda la figura solo en los trazos del pincel de formas", () => {
    const base = {
      settings: { size: 20, opacity: 1, stabilizer: 0 },
      color: { r: 0, g: 0, b: 0, a: 1 },
      shape: "triangle" as const,
    };
    expect(createStroke({ ...base, brush: "shapes" }).shape).toBe("triangle");
    expect(createStroke({ ...base, brush: "pen" })).not.toHaveProperty("shape");
  });
});

describe("selectores", () => {
  it("selectElements y selectStrokes separan el log y devuelven la misma referencia si no cambia", () => {
    state().addStroke(stroke());
    addText();
    const elements = selectElements(state());
    const strokes = selectStrokes(state());
    expect(elements).toHaveLength(1);
    expect(strokes).toHaveLength(1);
    expect(selectElements(state())).toBe(elements);
    expect(selectStrokes(state())).toBe(strokes);
  });

  it("selectElements devuelve el mismo array si solo cambian los trazos", () => {
    const id = addText();
    const elements = selectElements(state());
    state().addStroke(stroke());
    expect(selectElements(state())).toBe(elements);
    state().undo();
    expect(selectElements(state())).toBe(elements);
    state().editElement(id, { text: "Hola" });
    expect(selectElements(state())).not.toBe(elements);
  });

  it("selectStrokeLayers separa el resaltador de la pintura y se memoriza", () => {
    const highlighter = {
      ...createStroke({
        brush: "highlighter",
        settings: { size: 30, opacity: 0.5, stabilizer: 0 },
        color: { r: 255, g: 230, b: 0, a: 1 },
      }),
      points: [{ x: 0, y: 0, pressure: 0.5 }],
    };
    state().addStroke(stroke());
    state().addStroke(highlighter);
    const layers = selectStrokeLayers(state());
    expect(layers.paint.map((entry) => entry.brush)).toEqual(["marker"]);
    expect(layers.highlight.map((entry) => entry.brush)).toEqual([
      "highlighter",
    ]);
    expect(selectStrokeLayers(state())).toBe(layers);
  });

  it("selectSelectedText devuelve null si lo seleccionado es una imagen", () => {
    addImage();
    expect(selectSelectedElement(state())).not.toBeNull();
    expect(selectSelectedText(state())).toBeNull();
  });
});

describe("Redux DevTools", () => {
  interface DevtoolsConnectOptions {
    stateSanitizer: (state: EditorStore) => object;
    features: Record<string, boolean>;
  }
  const devtoolsWindow = window as unknown as {
    __REDUX_DEVTOOLS_EXTENSION__?: object;
  };

  afterEach(() => {
    delete devtoolsWindow.__REDUX_DEVTOOLS_EXTENSION__;
  });

  it("recibe los trazos sin sus puntos, el historial sin sus versiones y sin viajar en el tiempo", () => {
    const connect = vi.fn<(options: DevtoolsConnectOptions) => object>(() => ({
      init: vi.fn(),
      send: vi.fn(),
      subscribe: vi.fn(),
    }));
    devtoolsWindow.__REDUX_DEVTOOLS_EXTENSION__ = { connect };
    store = createEditorStore();
    state().addStroke(stroke());
    state().addStroke(stroke());
    state().undo();

    const [options] = connect.mock.calls[0];
    expect(options.stateSanitizer(state())).toMatchObject({
      log: [{ whatTask: "stroke", points: 1 }],
      past: 1,
      future: 1,
    });
    expect(options.features.jump).toBeFalsy();
    // El store sigue teniendo los puntos: el resumen es solo para DevTools.
    expect(selectStrokes(state())[0].points).toHaveLength(1);
  });
});

describe("notificaciones", () => {
  const song = createAudioClip({
    file: new File([""], "cancion.mp3", { type: "audio/mpeg" }),
    title: "cancion",
    artist: null,
    cover: null,
    duration: 222,
  });
  /** Lo que ocupa cada una: [inicio, fin], en el orden en que salen. */
  const spans = () =>
    selectNotifications(state()).map((notification) => [
      notification.startSeconds,
      notification.startSeconds + toastTiming(notification).total,
    ]);
  const notification = (id: string) =>
    selectNotifications(state()).find((candidate) => candidate.id === id)!;

  beforeEach(() => {
    state().newDocument({ width: 1000, height: 2000 });
  });

  it("la primera va arriba en el centro; las siguientes, detrás de la última y en su sitio", () => {
    const first = state().addNotification()!;
    expect(state().selectedElementId).toBe(first);
    expect(selectShownNotificationId(state())).toBe(first);
    // El 70 % del ancho (el lado más corto), centrada, a un 4 % del borde.
    expect(notification(first)).toMatchObject({
      kind: "success",
      anchor: "top-center",
      scale: 2.8,
      x: 150,
      y: 40,
      startSeconds: 0,
    });
    expect(selectHasAnimation(state())).toBe(true);

    state().editElement(first, { x: 10, y: 20, rotation: 15 });
    state().editNotification(first, { theme: "dark" });
    const second = state().addNotification()!;
    expect(notification(second)).toMatchObject({
      kind: "info",
      theme: "dark",
      x: 10,
      y: 20,
      rotation: 15,
      staySeconds: 5,
    });
    // Un segundo después de que termine la primera (8,6 s).
    expect(spans()).toEqual([
      [0, expect.closeTo(8.6)],
      [expect.closeTo(9.6), expect.closeTo(16.2)],
    ]);
    state().undo();
    expect(selectNotifications(state())).toHaveLength(1);
  });

  it("si una dura más, empuja a las de después sin pasarse del audio", () => {
    state().setAudio({ ...song, length: 15 });
    const first = state().addNotification()!;
    state().editNotification(first, { staySeconds: 5 });
    const second = state().addNotification()!;
    // No empieza antes de que termine la anterior.
    state().editNotification(second, { startSeconds: 0 });
    expect(notification(second).startSeconds).toBeCloseTo(6.6);

    state().editNotification(first, { staySeconds: 6 });
    expect(spans()[1][0]).toBeCloseTo(7.6);

    // No caben las dos: la primera se queda menos.
    state().editNotification(first, { staySeconds: 8 });
    expect(notification(first).staySeconds).toBeCloseTo(6.8);
    expect(spans()[1]).toEqual([expect.closeTo(8.4), expect.closeTo(15)]);

    // Ni se sale del audio.
    state().editNotification(first, { staySeconds: 5 });
    state().editNotification(second, { startSeconds: 100 });
    expect(notification(second).startSeconds).toBeCloseTo(8.4);
  });

  it("mover una la cambia con la de al lado en el mismo tramo, y se puede deshacer", () => {
    const [first, second, third] = [1, 2, 3].map(() =>
      state().addNotification()!
    );
    // La 1 dura más que la 2: al cambiarlas, cambian sus momentos.
    state().editNotification(first, { staySeconds: 8 });
    const before = spans();
    state().moveNotification(second, -1);
    const after = spans();
    expect(selectNotifications(state()).map(({ id }) => id)).toEqual([
      second,
      first,
      third,
    ]);
    // La que sube empieza donde la 1; la que baja termina donde la 2.
    expect(after[0][0]).toBeCloseTo(before[0][0]);
    expect(after[1][1]).toBeCloseTo(before[1][1]);
    // El hueco entre las dos se conserva, y la 3 no se mueve.
    expect(after[1][0] - after[0][1]).toBeCloseTo(before[1][0] - before[0][1]);
    expect(after[2]).toEqual(before[2]);
    // Ya es la primera: moverla antes no hace nada ni añade un paso.
    state().moveNotification(second, -1);
    expect(spans()).toEqual(after);
    state().undo();
    expect(spans()).toEqual(before);
  });

  it("quitar una no mueve las demás, y se puede deshacer", () => {
    const [first, second, third] = [1, 2, 3].map(() =>
      state().addNotification()!
    );
    const before = spans();
    state().startNotificationEditing(second);
    expect(state().editingNotificationId).toBe(second);
    state().removeElement(second);
    expect(state().editingNotificationId).toBeNull();
    expect(spans()).toEqual([before[0], before[2]]);
    // La que se veía ya no está: se ve la primera.
    expect(selectShownNotificationId(state())).toBe(first);
    state().undo();
    expect(spans()).toEqual(before);
    expect(notification(third).startSeconds).toBeCloseTo(before[2][0]);
  });

  it("borrar el dibujo cierra el panel, y deshacerlo no lo vuelve a abrir", () => {
    state().startNotificationEditing(state().addNotification()!);
    state().clearLog();
    state().undo();
    expect(spans()).toHaveLength(1);
    expect(state().editingNotificationId).toBeNull();
  });

  it("lo que se queda va de 3 a 7 s, lo que carga de 1,5 a 3, hay 10 como mucho y no se duplican", () => {
    const first = state().addNotification()!;
    state().editNotification(first, { staySeconds: 40 });
    expect(notification(first).staySeconds).toBe(7);
    state().editNotification(first, { staySeconds: 1 });
    expect(notification(first).staySeconds).toBe(3);
    state().editNotification(first, { isLoading: true, loadingSeconds: 10 });
    expect(notification(first).loadingSeconds).toBe(3);
    state().editNotification(first, { loadingSeconds: 0.5 });
    expect(notification(first).loadingSeconds).toBe(1.5);
    for (let count = 1; count < 10; count++) state().addNotification();
    expect(state().addNotification()).toBeNull();
    expect(selectNotifications(state())).toHaveLength(10);
    expect(state().duplicateElement(first, { x: 10, y: 10 })).toBeNull();
  });

  it("con un audio corto se queda lo mínimo y, si ni así cabe, no se pone", () => {
    state().setAudio(createAudioClip({ ...song, duration: 8 }));
    const first = state().addNotification()!;
    expect(notification(first).staySeconds).toBe(3);
    expect(state().addNotification()).toBeNull();
  });
});

describe("clima", () => {
  const newWeather = {
    center: { x: 500, y: 1000 },
    scale: 2,
    unit: "C" as const,
  };

  beforeEach(() => {
    state().newDocument({ width: 1000, height: 2000 });
  });

  it("addWeather lo pone centrado, encima de todo y seleccionado, Soleado, animado y a 24 °C", () => {
    addText();
    const id = state().addWeather(newWeather);
    const weather = selectWeather(state())!;
    expect(weather).toMatchObject({
      id,
      x: 300,
      y: 800,
      scale: 2,
      design: "sunny",
      typed: { value: 24, unit: "C" },
      unit: "C",
      isAnimated: true,
    });
    expect(weather.zIndex).toBeGreaterThan(selectElements(state())[0].zIndex);
    expect(state().selectedElementId).toBe(id);
  });

  it("en °F empieza a 75 °F", () => {
    state().addWeather({ ...newWeather, unit: "F" });
    expect(selectWeather(state())).toMatchObject({
      typed: { value: 75, unit: "F" },
      unit: "F",
    });
  });

  it("solo hay uno: otro addWeather devuelve el que ya está, sin un paso más; no se duplica", () => {
    const id = state().addWeather(newWeather);
    const steps = state().past.length;
    expect(state().addWeather({ ...newWeather, unit: "F" })).toBe(id);
    expect(state().past).toHaveLength(steps);
    expect(state().duplicateElement(id, { x: 10, y: 10 })).toBeNull();
    expect(selectElements(state())).toHaveLength(1);
  });

  it("escribir la temperatura seguida es un solo paso del historial", () => {
    const id = state().addWeather(newWeather);
    const steps = state().past.length;
    for (const value of [1, 12, 10]) {
      state().editElement(
        id,
        { typed: { value, unit: "C" } },
        "weather-temperature"
      );
    }
    expect(state().past).toHaveLength(steps + 1);
    expect(selectWeather(state())!.typed?.value).toBe(10);
    state().undo();
    expect(selectWeather(state())!.typed?.value).toBe(24);
  });

  it("el panel se abre solo con un clima y se cierra si el clima desaparece (deshacer)", () => {
    state().startWeatherEditing();
    expect(state().isEditingWeather).toBe(false);
    state().addWeather(newWeather);
    state().startWeatherEditing();
    expect(state().isEditingWeather).toBe(true);
    state().undo();
    expect(selectWeather(state())).toBeNull();
    expect(state().isEditingWeather).toBe(false);
    state().redo();
    expect(state().isEditingWeather).toBe(false);
  });

  it("borrar el dibujo cierra el panel, y deshacerlo no lo vuelve a abrir", () => {
    state().addWeather(newWeather);
    state().startWeatherEditing();
    state().clearLog();
    expect(state().isEditingWeather).toBe(false);
    state().undo();
    expect(selectWeather(state())).not.toBeNull();
    expect(state().isEditingWeather).toBe(false);
  });

  it("«Animado» deja exportar como video; «Quieto», no", () => {
    const id = state().addWeather(newWeather);
    expect(selectHasAnimation(state())).toBe(true);
    state().editElement(id, { isAnimated: false });
    expect(selectHasAnimation(state())).toBe(false);
  });
});

describe("fotos con marco", () => {
  const newFrame = {
    x: 100,
    y: 200,
    scale: 2,
    src: "blob:foto",
    crop: { x: 0.5, y: 0.4, zoom: 1 },
    design: "polaroid" as const,
    color: 0 as const,
    photoDate: { year: 2024, month: 3, day: 12 },
  };

  beforeEach(() => {
    state().newDocument({ width: 1000, height: 2000 });
  });

  it("varias se ponen encima de todo y en orden, con la última seleccionada, y se quitan con un solo Deshacer", () => {
    addText();
    const before = state().log;
    const ids = state().addPhotoFrames([newFrame, { ...newFrame, x: 500 }]);
    const [text, first, second] = selectElements(state());
    expect([first.id, second.id]).toEqual(ids);
    expect(first).toMatchObject({
      ...newFrame,
      whatTask: "photoFrame",
      title: "",
      customDate: null,
      isDateShown: true,
      rotation: 0,
    });
    expect(first.zIndex).toBeGreaterThan(text.zIndex);
    expect(second.zIndex).toBeGreaterThan(first.zIndex);
    expect(state().selectedElementId).toBe(second.id);
    state().undo();
    expect(state().log).toBe(before);
  });

  it("sin ninguna foto, o sin ningún cambio, no queda un paso vacío en el historial", () => {
    const { past } = state();
    expect(state().addPhotoFrames([])).toEqual([]);
    state().editPhotoFrames([]);
    expect(state().past).toBe(past);
  });

  it("editPhotoFrames cambia varias en un solo paso, cada una con lo suyo, y deja las demás", () => {
    const [first, second, third] = state().addPhotoFrames([
      newFrame,
      newFrame,
      newFrame,
    ]);
    const before = state().log;
    state().editPhotoFrames([
      { id: first, patch: { design: "film", x: 1 } },
      { id: third, patch: { design: "film", x: 3 } },
    ]);
    expect(selectElements(state())).toMatchObject([
      { id: first, design: "film", x: 1 },
      { id: second, design: "polaroid", x: 100 },
      { id: third, design: "film", x: 3 },
    ]);
    state().undo();
    expect(state().log).toBe(before);
  });

  it("el panel se abre solo con una foto con marco, pasa a la que se elige y se cierra si desaparece", () => {
    addText();
    const text = state().selectedElementId!;
    state().startPhotoFrameEditing(text);
    expect(state().editingPhotoFrameId).toBeNull();
    const [first, second] = state().addPhotoFrames([newFrame, newFrame]);
    state().startPhotoFrameEditing(second);
    state().selectElement(first);
    expect(selectEditingPhotoFrame(state())?.id).toBe(first);
    state().undo();
    expect(state().editingPhotoFrameId).toBeNull();
  });

  it("se duplica con su foto, su título y su marco", () => {
    const [id] = state().addPhotoFrames([newFrame]);
    state().editElement(id, { title: "Toby", design: "stamp", color: 2 });
    expect(state().duplicateElement(id, { x: 10, y: 10 })).not.toBeNull();
    expect(selectSelectedElement(state())).toMatchObject({
      src: "blob:foto",
      title: "Toby",
      design: "stamp",
      color: 2,
      x: 110,
      y: 210,
    });
  });
});

describe("hora y fecha", () => {
  const newTime = {
    x: 100,
    y: 200,
    scale: 2,
    design: "pill" as const,
    color: 0 as const,
    hour: 21,
    minute: 5,
    isTwelveHour: true,
  };
  const newDate = {
    x: 300,
    y: 400,
    scale: 1.5,
    design: "calendar" as const,
    color: 1 as const,
    year: 2026,
    month: 12,
    day: 23,
  };

  beforeEach(() => {
    state().newDocument({ width: 1000, height: 2000 });
  });

  it("addTime y addDate los ponen donde se pide, encima de todo y seleccionados; la hora empieza «Animado»", () => {
    addText();
    const time = state().addTime(newTime);
    expect(state().selectedElementId).toBe(time);
    const date = state().addDate(newDate);
    expect(state().selectedElementId).toBe(date);
    const [text, timeElement, dateElement] = selectElements(state());
    expect(timeElement).toMatchObject({
      ...newTime,
      id: time,
      whatTask: "time",
      rotation: 0,
      isAnimated: true,
    });
    expect(dateElement).toMatchObject({
      ...newDate,
      id: date,
      whatTask: "date",
    });
    expect(timeElement.zIndex).toBeGreaterThan(text.zIndex);
    expect(dateElement.zIndex).toBeGreaterThan(timeElement.zIndex);
  });

  it("puede haber varios, y se duplican con su hora y su estilo", () => {
    const first = state().addTime(newTime);
    state().addTime({ ...newTime, hour: 8 });
    const copy = state().duplicateElement(first, { x: 10, y: 10 });
    expect(copy).not.toBeNull();
    expect(selectElements(state())).toHaveLength(3);
    expect(selectSelectedElement(state())).toMatchObject({
      whatTask: "time",
      hour: 21,
      minute: 5,
      design: "pill",
      x: 110,
      y: 210,
    });
  });

  it("el panel se abre solo con una hora o una fecha y se cierra si desaparece", () => {
    addText();
    const text = state().selectedElementId!;
    state().startTimeDateEditing(text);
    expect(state().editingTimeDateId).toBeNull();
    const date = state().addDate(newDate);
    state().startTimeDateEditing(date);
    expect(selectEditingTimeDate(state())?.id).toBe(date);
    state().undo();
    expect(state().editingTimeDateId).toBeNull();
    state().redo();
    state().startTimeDateEditing(date);
    state().removeElement(date);
    expect(selectEditingTimeDate(state())).toBeNull();
    state().stopTimeDateEditing();
    expect(state().editingTimeDateId).toBeNull();
  });

  it("borrar el dibujo cierra el panel, y deshacerlo no lo vuelve a abrir", () => {
    state().startTimeDateEditing(state().addTime(newTime));
    state().clearLog();
    state().undo();
    expect(selectElements(state())).toHaveLength(1);
    expect(state().editingTimeDateId).toBeNull();
  });

  it("con el panel de un sticker abierto, elegir otro abre el suyo; con todos cerrados o elegir uno sin panel, no", () => {
    const time = state().addTime(newTime);
    const date = state().addDate(newDate);
    const notification = state().addNotification()!;
    state().selectElement(time);
    expect(state().editingTimeDateId).toBeNull();

    state().startTimeDateEditing(time);
    state().selectElement(date);
    expect(state().editingTimeDateId).toBe(date);
    addText();
    state().selectElement(state().selectedElementId);
    expect(state().editingTimeDateId).toBe(date);
    state().selectElement(null);
    expect(state().editingTimeDateId).toBe(date);
    const copy = state().duplicateElement(date, { x: 10, y: 10 });
    expect(state().editingTimeDateId).toBe(copy);
    state().selectElement(notification);
    expect(state().editingNotificationId).toBe(notification);
  });

  it("una hora nueva, «Animado», deja exportar como video; «Quieto», no", () => {
    const id = state().addTime(newTime);
    expect(selectHasAnimation(state())).toBe(true);
    state().editElement(id, { isAnimated: false });
    expect(selectHasAnimation(state())).toBe(false);
  });
});

describe("filtro de un texto", () => {
  it("se mueve: deja exportar como video; al deshacer, se quita", () => {
    const id = state().addText({ x: 10, y: 20 }, 80);
    state().editElement(id, { text: "Hola", filter: "neon" });
    expect(selectHasAnimation(state())).toBe(true);
    state().undo();
    expect(selectHasAnimation(state())).toBe(false);
  });
});
