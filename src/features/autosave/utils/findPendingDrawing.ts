import { editorStore } from "../../../editor/store/editorStore";
import {
  deleteDrawing,
  listDrawings,
  listStoredIds,
  type ListedDrawing,
} from "./drawingStorage";
import { rememberTabDrawing, rememberedTabDrawing } from "./rememberedDrawing";
import { DRAWING_VERSION } from "./savedDrawing";
import {
  heldDrawingId,
  holdDrawing,
  releaseDrawing,
  whileUnheld,
} from "./tabDrawing";

/**
 * Al recargar, la página anterior puede tardar un momento en soltar el
 * dibujo. Si sigue ocupado, es que la pestaña se duplicó y lo tiene la otra.
 */
const RELOAD_WAIT_MS = 1000;

/** Cuánto se guarda un dibujo que quedó sin abrir detrás de otro más nuevo. */
export const LEFTOVER_DAYS = 7;
const LEFTOVER_MS = LEFTOVER_DAYS * 24 * 60 * 60 * 1000;

const isAnythingOpen = () => editorStore.getState().documentId !== null;

/**
 * Borra lo que ya nadie va a abrir: los dibujos viejos de pestañas cerradas y
 * los que se dejaron a medio guardar o a medio borrar.
 */
const deleteLeftovers = async (saved: readonly ListedDrawing[]) => {
  const oldest = Date.now() - LEFTOVER_MS;
  const kept = new Set(
    saved.filter(({ savedAt }) => savedAt >= oldest).map(({ id }) => id)
  );
  for (const id of await listStoredIds()) {
    if (kept.has(id) || id === heldDrawingId()) continue;
    await whileUnheld(id, () => deleteDrawing(id));
  }
};

/**
 * Busca el dibujo que se puede seguir editando y se queda con él: el de esta
 * pestaña si se recargó o, si no, el más reciente que no tenga abierto otra.
 * Devuelve su id (null si no hay ninguno).
 */
export const findPendingDrawing = async () => {
  const saved = await listDrawings();
  // Uno guardado por una versión más nueva de la app no se sabría abrir.
  const openable = saved.filter(({ version }) => version <= DRAWING_VERSION);
  const remembered = rememberedTabDrawing();
  const candidates = [
    ...openable.filter(({ id }) => id === remembered),
    ...openable.filter(({ id }) => id !== remembered),
  ];
  let found: string | null = null;
  for (const { id } of candidates) {
    if (isAnythingOpen()) break;
    if (!(await holdDrawing(id, id === remembered ? RELOAD_WAIT_MS : 0))) {
      continue;
    }
    // Mientras se esperaba se abrió otra cosa: esa es ya la de esta pestaña.
    if (isAnythingOpen()) {
      releaseDrawing();
      break;
    }
    rememberTabDrawing(id);
    found = id;
    break;
  }
  // Sin prisa y aparte: el inicio no espera a la limpieza.
  void deleteLeftovers(saved).catch((error: unknown) => console.error(error));
  return found;
};
