import { useEffect } from "react";
import { BRUSH_SIZE_RANGE } from "../../../editor/model/factories";
import { editTextStyle } from "../../../editor/stage/editTextStyle";
import {
  duplicateSelectedElement,
  removeSelectedElement,
} from "../../../editor/stage/selectedElementActions";
import { ZOOM_STEP, viewStore } from "../../../editor/stage/viewStore";
import { editorStore } from "../../../editor/store/editorStore";
import { uiStore } from "../../../app/uiStore";
import {
  selectCurrentBrush,
  selectSelectedText,
} from "../../../editor/store/selectors";
import { toggledFontWeight } from "../../text";
import { selectStrip, toggleDocumentPlayback } from "../../video";
import { isTypingTarget } from "../../../lib/isTypingTarget";
import {
  getShortcutAction,
  type ShortcutAction,
} from "../utils/getShortcutAction";

const run = (action: ShortcutAction, isInOverlay: boolean) => {
  const editor = editorStore.getState();
  const view = viewStore.getState();
  // En Reproductor, el historial que se ve es el del video. Dentro de un panel
  // no: ahí el único que edita es Fondo, que es del dibujo.
  const isVideoHistory = editor.mode === "player" && !isInOverlay;
  switch (action.type) {
    case "undo":
      return isVideoHistory ? editor.undoVideo() : editor.undo();
    case "redo":
      return isVideoHistory ? editor.redoVideo() : editor.redo();
    case "fit":
      return view.fitToScreen();
    case "zoomIn":
      return view.zoomBy(ZOOM_STEP);
    case "zoomOut":
      return view.zoomBy(1 / ZOOM_STEP);
    case "drawBrush":
      return editor.selectDrawBrush();
    case "eraser":
      return editor.selectEraser();
    case "deleteElement":
      return removeSelectedElement();
    case "duplicateElement":
      return duplicateSelectedElement();
    case "toggleBold": {
      const text = selectSelectedText(editor);
      if (!text) return;
      return editTextStyle(text.id, { fontWeight: toggledFontWeight(text) });
    }
    case "deselect":
      return editor.mode === "player"
        ? selectStrip(null)
        : editor.selectElement(null);
    case "export":
      // No mientras ya se exporta o hay otro diálogo abierto.
      if (editor.status !== "idle" || uiStore.getState().dialog) return;
      return uiStore.getState().openDialog("export");
    case "showShortcuts":
      if (uiStore.getState().dialog) return;
      return uiStore.getState().openDialog("shortcuts");
    case "toggleBars":
      return uiStore.getState().toggleBars();
    case "toggleGrid":
      return uiStore.getState().toggleGrid();
    case "togglePlayback":
      return toggleDocumentPlayback();
    case "brushSize": {
      const { size } = selectCurrentBrush(editor);
      const scaled = Math.round(size * action.factor);
      // Al menos 1 px de cambio: con pinceles pequeños, ×1.25 redondeado no
      // movería el tamaño.
      const next =
        scaled === size ? size + Math.sign(action.factor - 1) : scaled;
      return editor.setBrushSize(
        Math.min(BRUSH_SIZE_RANGE.max, Math.max(BRUSH_SIZE_RANGE.min, next))
      );
    }
  }
};

/** El foco está en un panel, un diálogo o un menú. */
const isInsideOverlay = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest('[role="dialog"], [role="alertdialog"], [role="menu"]') !==
    null;

/**
 * Atajos de teclado del editor (ver `getShortcutAction`). No actúan:
 * - mientras se abre o se exporta algo;
 * - mientras se escribe en un texto o en un campo (ahí Ctrl + Z deshace lo
 *   escrito);
 * - si un componente ya usó la tecla (p. ej. Supr en una parada del
 *   degradado la quita);
 * - Supr y Escape dentro de un panel o un menú son de ese panel (Escape lo
 *   cierra): no borran ni deseleccionan el texto que se está editando.
 */
export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        isTypingTarget(event.target)
      ) {
        return;
      }
      const { mode, status } = editorStore.getState();
      // Mientras se abre o se exporta algo no se toca el documento: un video
      // tarda en exportarse, y deshacer a medias no cambiaría lo que sale.
      if (status !== "idle") return;
      const action = getShortcutAction(event, mode);
      if (!action) return;
      const actsOnSelection =
        action.type === "deleteElement" || action.type === "deselect";
      const isInOverlay = isInsideOverlay(event.target);
      if (actsOnSelection && isInOverlay) return;
      // Evita la acción del navegador (p. ej. Ctrl + = haría zoom de la página).
      event.preventDefault();
      run(action, isInOverlay);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
