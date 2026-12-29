import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";
import { createEditorStore } from "../../../editor/store/editorStore";
import { objectUrlFor, releaseUnusedUrls } from "./objectUrlFor";
import { watchUnusedFiles } from "./watchUnusedFiles";

let store: ReturnType<typeof createEditorStore>;
let stopWatching: () => void;
let revokeObjectURL: Mock<(url: string) => void>;
let fileCount = 0;

/** Un archivo con un contenido que no tiene ningún otro del test. */
const createFile = () =>
  new File([`archivo ${++fileCount}`], "foto.png", { type: "image/png" });

/** Inserta el archivo como lo hace «Archivos». Devuelve su URL. */
const insert = async (file: File) => {
  const url = await objectUrlFor(file);
  store.getState().addImages([
    {
      src: url.src,
      width: 10,
      height: 10,
      center: { x: 0, y: 0 },
      animation: "none",
    },
  ]);
  url.keep();
  return url.src;
};

/** Un cambio cualquiera que pasa por el historial. */
const makeOtherChange = () => store.getState().addText({ x: 0, y: 0 }, 40);

/** Deja pasar la tarea en la que se sueltan los archivos. */
const releasePending = () => vi.runOnlyPendingTimers();

beforeEach(() => {
  vi.useFakeTimers();
  let urlCount = 0;
  URL.createObjectURL = vi.fn(() => `blob:test/${++urlCount}`);
  revokeObjectURL = vi.fn<(url: string) => void>();
  URL.revokeObjectURL = revokeObjectURL;
  store = createEditorStore();
  stopWatching = watchUnusedFiles(store);
});

afterEach(() => {
  stopWatching();
  // El registro de URL es del módulo: el test siguiente empieza sin ninguna.
  releaseUnusedUrls(new Set());
  vi.useRealTimers();
});

describe("watchUnusedFiles", () => {
  it("no suelta un archivo que aún se puede recuperar con Deshacer o Rehacer", async () => {
    await insert(createFile());

    // «Borrar el dibujo»: sigue en el historial.
    store.getState().clearLog();
    releasePending();
    expect(revokeObjectURL).not.toHaveBeenCalled();

    // Deshecha su inserción: Rehacer la devuelve.
    store.getState().undo();
    store.getState().undo();
    releasePending();
    expect(revokeObjectURL).not.toHaveBeenCalled();
  });

  it("no suelta la foto de un marco mientras la use, y la suelta al cambiarla y salir del historial", async () => {
    const url = await objectUrlFor(createFile());
    const [id] = store.getState().addPhotoFrames([
      {
        src: url.src,
        crop: { x: 0.5, y: 0.5, zoom: 1 },
        design: "polaroid",
        color: 0,
        photoDate: null,
        x: 0,
        y: 0,
        scale: 1,
      },
    ]);
    url.keep();
    store.getState().editElement(id, { title: "Toby" });
    releasePending();
    expect(revokeObjectURL).not.toHaveBeenCalled();

    // Deshecha su inserción, otro cambio la saca del historial.
    store.getState().undo();
    store.getState().undo();
    makeOtherChange();
    releasePending();
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(url.src);
  });

  it("suelta el archivo al hacer otro cambio después de deshacer su inserción", async () => {
    const src = await insert(createFile());
    store.getState().undo();

    makeOtherChange();
    releasePending();

    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(src);
  });

  it("suelta los archivos al empezar otro documento, y el mismo archivo se vuelve a insertar con otra URL", async () => {
    const file = createFile();
    const src = await insert(file);

    store.getState().resetDrawing();
    releasePending();
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(src);

    expect(await insert(file)).not.toBe(src);
  });

  it("no suelta un archivo que se está volviendo a insertar", async () => {
    const file = createFile();
    const src = await insert(file);
    // Se vuelve a elegir el mismo archivo: comparte la URL mientras se lee…
    const reinserting = await objectUrlFor(file);
    expect(reinserting.src).toBe(src);

    // …y mientras tanto se empieza otro documento.
    store.getState().resetDrawing();
    releasePending();
    expect(revokeObjectURL).not.toHaveBeenCalled();

    // Al final no se insertó: ya se puede soltar.
    reinserting.release();
    makeOtherChange();
    releasePending();
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(src);
  });
});
