import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAudioClip } from "../../../editor/model/audioClip";
import { partnerColor } from "../../../editor/elements/partnerColor";
import {
  createDefaultTextStyle,
  createStroke,
} from "../../../editor/model/factories";
import {
  hasSourceFile,
  type MusicCardElement,
  type TextElement,
} from "../../../editor/model/types";
import type { SavedAudio, SavedEntry } from "./savedDrawing";
import {
  createEditorStore,
  EMPTY_PHOTO,
  type DocumentSnapshot,
} from "../../../editor/store/editorStore";
import * as fakeDatabase from "../../../test/idbKeyval";
import { createFakeVideoSource, mockObjectUrls } from "../../../test/video";
import { openVideoFile } from "../../home";
import { insertedFile, reinsertFile } from "../../images";
import { createDrawingRecorder, type DrawingChanges } from "./drawingRecorder";
import {
  entryNumbersIn,
  fileNumbersIn,
  restoreDrawing,
} from "./restoreDrawing";

// Decodificar una foto necesita un navegador: basta con saber qué archivo se
// abre.
vi.mock("../../home", () => ({
  openImageFile: async (file: File) => ({
    source: document.createElement("canvas"),
    preview: document.createElement("canvas"),
    mimeType: file.type,
    fileName: "playa",
    file,
    video: null,
    size: { width: 1, height: 1 },
  }),
  openVideoFile: vi.fn(),
}));

const photoFile = new File(["foto"], "playa.png", { type: "image/png" });
const stickerFile = new File(["sticker"], "sol.png", { type: "image/png" });
const framedFile = new File(["toby"], "toby.jpg", { type: "image/jpeg" });
const songFile = new File(["canción"], "tema.mp3", { type: "audio/mpeg" });
const coverFile = new Blob(["carátula"], { type: "image/png" });

let store: ReturnType<typeof createEditorStore>;
const state = () => store.getState();

const stroke = () => ({
  ...createStroke({
    brush: "pen",
    settings: { size: 10, opacity: 1, stabilizer: 0 },
    color: { r: 0, g: 0, b: 0, a: 1 },
  }),
  points: [{ x: 1, y: 2, pressure: 0.5 }],
});

const openPhoto = () =>
  state().loadPhoto({
    source: document.createElement("canvas"),
    preview: document.createElement("canvas"),
    mimeType: "image/png",
    fileName: "playa",
    file: photoFile,
    video: null,
    size: { width: 640, height: 480 },
  });

const insertSticker = async () => {
  const src = await reinsertFile(stickerFile);
  state().addImages([
    { src, width: 50, height: 50, center: { x: 9, y: 9 }, animation: "none" },
  ]);
};

const insertPhotoFrame = async () => {
  const src = await reinsertFile(framedFile);
  const [id] = state().addPhotoFrames([
    {
      src,
      crop: { x: 0.2, y: 0.4, zoom: 1.5 },
      design: "clothesline",
      color: 1,
      photoDate: null,
      x: 3,
      y: 4,
      scale: 2,
    },
  ]);
  state().editElement(id, {
    title: "Playa",
    customDate: { year: 2025, month: 8, day: 15 },
  });
};

const addSong = () =>
  state().setAudio(
    createAudioClip({
      file: songFile,
      title: "Tema",
      artist: null,
      cover: coverFile,
      duration: 60,
    })
  );

/** Guarda y vuelve a abrir, pasando por la copia que hace la base de datos. */
const saveAndReopen = async (
  { drawing, newEntries, newFiles }: DrawingChanges,
  { withoutFile }: { withoutFile?: Blob } = {}
) => {
  await fakeDatabase.set(["d"], { drawing, entries: [...newEntries] });
  const saved = (await fakeDatabase.get(["d"])) as {
    drawing: typeof drawing;
    entries: [number, SavedEntry][];
  };
  const files = new Map(
    [...newFiles].filter(([, file]) => file !== withoutFile)
  ) as Map<number, File>;
  return restoreDrawing(saved.drawing, new Map(saved.entries), files);
};

/** Un paso del historial, con las imágenes y los marcos por su archivo y no por su URL. */
const comparable = ({ log, backdrop, audio }: DocumentSnapshot) => ({
  log: log.map((entry) =>
    hasSourceFile(entry)
      ? { ...entry, src: insertedFile(entry.src)?.name }
      : entry
  ),
  backdrop,
  audio,
});

/** Sigue de un test a otro: `objectUrlFor` recuerda las URL que ya dio. */
let urlCount = 0;

beforeEach(() => {
  vi.stubGlobal(
    "URL",
    Object.assign(URL, {
      createObjectURL: () => `blob:${++urlCount}`,
      revokeObjectURL: () => {},
    })
  );
  fakeDatabase.resetFakeDatabase();
  store = createEditorStore();
});

describe("guardar y volver a abrir un dibujo", () => {
  it("vuelve igual: la foto, los trazos, los elementos, el audio, el pincel y todo el historial", async () => {
    openPhoto();
    state().addStroke(stroke());
    const textId = state().addText({ x: 5, y: 6 }, 40);
    state().fillNewText(textId, () => ({ text: "hola", x: 5, y: 6 }));
    state().stopTextEditing();
    await insertSticker();
    addSong();
    state().setBackdrop({
      fill: { kind: "color", color: { r: 255, g: 0, b: 0, a: 1 } },
      opacity: 0.5,
      blend: "multiply",
    });
    state().undo();
    state().setBrushPreset("marker");
    state().setBrushSize(33);
    const before = state();

    const { document } = await saveAndReopen(
      createDrawingRecorder().record(before, null)
    );

    expect(comparable(document)).toEqual(comparable(before));
    expect(document.past.map(comparable)).toEqual(before.past.map(comparable));
    expect(document.future.map(comparable)).toEqual(
      before.future.map(comparable)
    );
    expect(document.photo.file).toBe(photoFile);
    expect(document.canvasSize).toEqual({ width: 640, height: 480 });
    expect(document.brush).toEqual(before.brush);
    expect(document.selectedElementId).toBe(before.selectedElementId);
    // El historial comparte los objetos, como antes: no ocupa de más.
    expect(document.past.at(-1)?.log[0]).toBe(document.log[0]);
    expect(document.future[0].audio).toBe(document.audio);
  });

  it("una foto con marco vuelve igual, con su foto, su título y su fecha", async () => {
    openPhoto();
    await insertPhotoFrame();
    const before = state();

    const { document } = await saveAndReopen(
      createDrawingRecorder().record(before, null)
    );

    expect(comparable(document)).toEqual(comparable(before));
    expect(comparable(document).log).toMatchObject([{ src: "toby.jpg" }]);
    expect(document.past.map(comparable)).toEqual(before.past.map(comparable));
  });

  it("a un texto guardado antes de haber interletrado y fondo desenfocado le pone los normales", async () => {
    const textId = state().addText({ x: 5, y: 6 }, 40);
    state().fillNewText(textId, () => ({ text: "hola", x: 5, y: 6 }));
    state().stopTextEditing();
    const changes = createDrawingRecorder().record(state(), null);
    const oldEntries = [...changes.newEntries].map(([number, entry]) => {
      const old: Partial<TextElement> = { ...(entry as TextElement) };
      delete old.letterSpacing;
      const { isBlurred, blur, blurredOpacity, ...oldBox } = (
        entry as TextElement
      ).background;
      expect([isBlurred, blur, blurredOpacity]).toEqual([false, 0.4, 0.5]);
      old.background = oldBox as TextElement["background"];
      return [number, old] as [number, SavedEntry];
    });

    const { document } = await saveAndReopen({
      ...changes,
      newEntries: new Map(oldEntries),
    });
    expect(document.log[0]).toEqual(state().log[0]);
    expect(document.log[0]).toHaveProperty("letterSpacing", 0);
  });

  it("un texto guardado antes de «Color principal» se ve igual, y su caja oculta va a juego con las letras", async () => {
    const red = { r: 255, g: 59, b: 96, a: 1 };
    const black = { r: 0, g: 0, b: 0, a: 0.5 };
    const addOldText = (isEnabled: boolean) => {
      const id = state().addText({ x: 5, y: 6 }, 40);
      state().fillNewText(id, () => ({ text: "hola", x: 5, y: 6 }));
      state().stopTextEditing();
      const { background } = createDefaultTextStyle();
      state().editElement(id, {
        customColor: red,
        background: { ...background, isEnabled, color: black },
      });
    };
    addOldText(true);
    addOldText(false);
    const changes = createDrawingRecorder().record(state(), null);
    const oldEntries = [...changes.newEntries].map(([number, entry]) => {
      const old: Partial<TextElement> = { ...(entry as TextElement) };
      delete old.isMainColorInText;
      return [number, old] as [number, SavedEntry];
    });

    const { document } = await saveAndReopen({
      ...changes,
      newEntries: new Map(oldEntries),
    });
    const [withBox, withoutBox] = document.log as TextElement[];
    expect(withBox).toMatchObject({
      customColor: red,
      background: { isEnabled: true, color: black },
    });
    expect(withoutBox).toMatchObject({
      customColor: red,
      background: {
        isEnabled: false,
        color: { ...partnerColor(red), a: black.a },
      },
    });
  });

  it("una tarjeta guardada antes de haber lista de colores vuelve en el primero", async () => {
    addSong();
    state().addMusicCard({ style: "pill", center: { x: 9, y: 9 }, scale: 1 });
    const changes = createDrawingRecorder().record(state(), null);
    const oldEntries = [...changes.newEntries].map(([number, entry]) => {
      const old: Partial<MusicCardElement> = { ...(entry as MusicCardElement) };
      delete old.color;
      return [number, old] as [number, SavedEntry];
    });

    const { document } = await saveAndReopen({
      ...changes,
      newEntries: new Map(oldEntries),
    });
    expect(document.log[0]).toEqual(state().log[0]);
    expect(document.log[0]).toHaveProperty("color", 0);
  });

  it("a un audio guardado antes de medir las bandas le quedan por leer", async () => {
    addSong();
    state().addAudioWaveform(songFile, {
      peaks: new Float32Array([1]),
      bandLevels: new Uint8Array([1, 2, 3, 4]),
    });
    const changes = createDrawingRecorder().record(state(), null);
    const same = await saveAndReopen(changes);
    expect(same.document.audio).toEqual(state().audio);

    delete (changes.drawing.current.audio as Partial<SavedAudio>).bandLevels;
    const { document } = await saveAndReopen(changes);
    expect(document.audio).toEqual({ ...state().audio, bandLevels: null });
  });

  it("el trozo del video vuelve con su historial, y un dibujo guardado sin él abre el video entero", async () => {
    mockObjectUrls();
    state().loadPhoto({
      ...EMPTY_PHOTO,
      video: createFakeVideoSource({ duration: 10 }),
      size: { width: 640, height: 360 },
    });
    const clip = { start: 2, length: 5, volume: 0.5 };
    state().setVideoClip({ ...clip, start: 0 });
    state().setVideoClip(clip);
    state().setVideoClip({ ...clip, volume: 1 });
    state().undoVideo();
    state().addStroke(stroke());
    const changes = createDrawingRecorder().record(state(), null);
    const { document } = await saveAndReopen(changes);
    expect(document).toMatchObject({
      videoClip: clip,
      videoPast: [
        { videoClip: null, audio: null },
        { videoClip: { ...clip, start: 0 }, audio: null },
      ],
      videoFuture: [{ videoClip: { ...clip, volume: 1 }, audio: null }],
    });

    delete changes.drawing.videoEdits;
    const old = await saveAndReopen(changes);
    expect(old.document).toMatchObject({
      videoClip: null,
      videoPast: [],
      videoFuture: [],
    });
  });

  it("el audio de un video vuelve con su historial, y un dibujo de la versión 2 se puede deshacer", async () => {
    mockObjectUrls();
    const video = createFakeVideoSource({ duration: 10 });
    const size = { width: 640, height: 360 };
    vi.mocked(openVideoFile).mockResolvedValue({ ...EMPTY_PHOTO, video, size });
    state().loadPhoto({ ...EMPTY_PHOTO, video, size });
    const clip = { start: 2, length: 5, volume: 0.5 };
    state().addStroke(stroke());
    addSong();
    const song = state().audio;
    state().setVideoClip(clip);
    state().setAudio(null);
    const changes = createDrawingRecorder().record(state(), null);
    // Ya no está en el documento, pero deshacer lo devuelve: sus archivos van.
    const entries = new Map(changes.newEntries);
    expect(fileNumbersIn(changes.drawing, entries)).toHaveLength(3);

    const { document } = await saveAndReopen(changes);
    store.getState().restoreDocument({ documentId: "d", ...document });
    expect(state().audio).toBeNull();
    state().undoVideo();
    expect(state()).toMatchObject({ audio: song, videoClip: clip });
    state().undo();
    expect(state().audio).toEqual(song);

    // Así se guardaba antes de poder poner audio en un video.
    const { drawing } = changes;
    drawing.videoEdits = {
      videoClip: clip,
      videoPast: [null],
      videoFuture: [],
    };
    drawing.past = drawing.past.map((step) => ({ ...step, audio: null }));
    const old = await saveAndReopen(changes);
    store.getState().restoreDocument({ documentId: "d", ...old.document });
    addSong();
    state().undo();
    expect(state().audio).not.toBeNull();
    state().undoVideo();
    state().undoVideo();
    expect(state()).toMatchObject({ audio: null, videoClip: null });
  });

  it("solo escribe lo nuevo, también al seguir con un dibujo que se volvió a abrir", async () => {
    openPhoto();
    state().addStroke(stroke());
    await insertSticker();
    const first = createDrawingRecorder().record(state(), null);
    expect(first.newEntries.size).toBe(2);
    expect(first.newFiles.size).toBe(2);

    const { document, recorder } = await saveAndReopen(first);
    store.getState().restoreDocument({ documentId: "d", ...document });
    expect(recorder.record(state(), null).newEntries.size).toBe(0);

    const added = stroke();
    state().addStroke(added);
    const changes = recorder.record(state(), null);
    expect([...changes.newEntries.values()]).toEqual([added]);
    expect(changes.newFiles.size).toBe(0);
    expect(changes.unusedEntries).toEqual([]);
    expect(changes.unusedFiles).toEqual([]);
  });

  it("lo que ya no usan el dibujo ni su historial se puede borrar", async () => {
    openPhoto();
    state().addStroke(stroke());
    await insertSticker();
    const recorder = createDrawingRecorder();
    const first = recorder.record(state(), null);
    for (const number of first.newFiles.keys()) recorder.markFileSaved(number);
    recorder.markDrawingSaved(first);

    // Deshecho, todavía se puede rehacer: no sobra nada.
    state().undo();
    expect(recorder.record(state(), null).unusedFiles).toEqual([]);

    // Con otro cambio, ya no: sobran el sticker y su archivo.
    state().addStroke(stroke());
    const changes = recorder.record(state(), null);
    expect(changes.unusedEntries).toHaveLength(1);
    expect(changes.unusedFiles).toEqual(
      [...first.newFiles]
        .filter(([, file]) => file === stickerFile)
        .map(([number]) => number)
    );
  });

  it("guarda lo que se está escribiendo, y no un texto en el que aún no hay nada", async () => {
    state().newDocument({ width: 100, height: 100 });
    const id = state().addText({ x: 5, y: 6 }, 40);
    const recorder = createDrawingRecorder();
    expect(recorder.record(state(), null).drawing.current.log).toEqual([]);

    state().editElement(id, { fontWeight: 700 });
    const { document } = await saveAndReopen(
      recorder.record(state(), { id, text: "a medias" })
    );
    expect(document.log).toMatchObject([{ id, text: "a medias" }]);
    // Al deshacer la negrita, el texto no se queda vacío.
    expect(document.past.at(-1)?.log).toMatchObject([{ id, text: "a medias" }]);
  });

  it("si falta el archivo de un sticker, se abre lo demás", async () => {
    openPhoto();
    state().addStroke(stroke());
    await insertSticker();
    const { document } = await saveAndReopen(
      createDrawingRecorder().record(state(), null),
      { withoutFile: stickerFile }
    );
    expect(document.log.map((entry) => entry.whatTask)).toEqual(["stroke"]);
    expect(document.selectedElementId).toBeNull();
    expect(document.mode).toBe("draw");
  });

  it("sabe qué entradas y archivos hay que leer para abrirlo", async () => {
    openPhoto();
    state().addStroke(stroke());
    await insertSticker();
    await insertPhotoFrame();
    addSong();
    state().undo();
    const { drawing, newEntries, newFiles } = createDrawingRecorder().record(
      state(),
      null
    );
    expect(entryNumbersIn(drawing).sort()).toEqual(
      [...newEntries.keys()].sort()
    );
    expect(fileNumbersIn(drawing, newEntries).sort()).toEqual(
      [...newFiles.keys()].sort()
    );
  });
});
