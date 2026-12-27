import type { KonvaEventObject } from "konva/lib/Node";
import { useMemo, useRef } from "react";
import { endNodeGesture, startNodeGesture } from "../elements/nodeGesture";
import type { EditorElement } from "../model/types";
import { editorStore } from "../store/editorStore";
import { changeStickerLook } from "./changeStickerLook";
import { hideGuides, startNodeSnapping } from "./guidesStore";

/**
 * Eventos de los elementos (solo en modo Texto): seleccionar, editar el texto
 * (tocar uno ya seleccionado o doble clic), cambiar el diseño de un sticker
 * (tocarlo ya seleccionado; su panel se abre con el lápiz de su barra),
 * arrastrar con imán a los bordes y al centro del documento, y guardar en el
 * historial al soltar.
 *
 * Devuelve siempre el mismo objeto (la escala de la vista se lee al arrastrar,
 * no al renderizar): así los nodos no se vuelven a renderizar en cada render
 * de la capa.
 */
export const useElementHandlers = () => {
  // ¿El elemento ya estaba seleccionado al apoyar el dedo? (tocar otra vez =
  // editar el texto o cambiar el diseño del sticker)
  const wasSelectedRef = useRef(false);
  /** El imán del arrastre en curso. */
  const snapDragRef = useRef<(() => void) | null>(null);

  return useMemo(
    () => ({
      forElement: (element: EditorElement) => {
        const { id } = element;
        const editText = () => {
          if (element.whatTask === "text") {
            editorStore.getState().startTextEditing(id);
          }
        };
        const tapSelected = () => {
          if (!wasSelectedRef.current) return;
          if (element.whatTask === "text") editText();
          else changeStickerLook(element);
        };
        return {
          onPointerDown: (event: KonvaEventObject<PointerEvent>) => {
            // El segundo dedo de un pellizco no cambia la selección: el
            // pellizco es para el elemento que tocó el primero.
            if (!event.evt.isPrimary) return;
            const { selectedElementId, selectElement } = editorStore.getState();
            wasSelectedRef.current = selectedElementId === id;
            selectElement(id);
          },
          onClick: tapSelected,
          onTap: tapSelected,
          onDblClick: editText,
          onDblTap: editText,
          onDragStart: (event: KonvaEventObject<DragEvent>) => {
            startNodeGesture(event.target);
            snapDragRef.current = startNodeSnapping(event.target);
          },
          onDragMove: () => snapDragRef.current?.(),
          onDragEnd: (event: KonvaEventObject<DragEvent>) => {
            snapDragRef.current = null;
            hideGuides();
            const node = event.target;
            endNodeGesture(node);
            editorStore
              .getState()
              .editElement(id, { x: node.x(), y: node.y() });
          },
        };
      },
    }),
    []
  );
};
