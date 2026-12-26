import { toast } from "../../../components/ui/Toast";
import { editorStore } from "../../../editor/store/editorStore";
import { pendingDrawingStore } from "../stores/pendingDrawingStore";

/*
 * El dibujo que quedó de la visita anterior. Esto va en el inicio; el código
 * que lee y abre el dibujo se descarga aparte.
 */

const CANNOT_OPEN_MESSAGE = "No se pudo abrir tu dibujo";

const loadSavedDrawings = () => import("./savedDrawings");

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

let search: Promise<string | null> | null = null;

const findOnce = async () => {
  let id: string | null = null;
  try {
    const { findPendingDrawing, readThumbnail } = await loadSavedDrawings();
    id = await findPendingDrawing();
    if (id !== null) {
      const thumbnail = await readThumbnail(id);
      pendingDrawingStore.setState({ thumbnail: thumbnail ?? null });
    }
  } catch (error) {
    // Sin IndexedDB (bloqueada por el usuario) no hay nada guardado.
    console.warn("No se pudo buscar el dibujo guardado", error);
  }
  pendingDrawingStore.setState({ isFound: id !== null });
  return id;
};

/** Busca, una sola vez por visita, si hay un dibujo guardado. */
export const lookForPendingDrawing = () => (search ??= findOnce());

/** «Seguir editando» el dibujo guardado: lo abre en el editor. */
export const openPendingDrawing = async () => {
  const { setStatus } = editorStore.getState();
  setStatus("loadingDrawing");
  try {
    const id = await lookForPendingDrawing();
    if (id === null) throw new Error("No hay ningún dibujo guardado");
    const { openSavedDrawing } = await loadSavedDrawings();
    await openSavedDrawing(id);
    // Los trazos se pintan al mostrarse el editor, y muchos pueden tardar: el
    // indicador de carga sigue hasta entonces, no un lienzo vacío.
    await nextFrame();
    await nextFrame();
  } catch (error) {
    console.error(error);
    toast.error(CANNOT_OPEN_MESSAGE);
  } finally {
    setStatus("idle");
  }
};
