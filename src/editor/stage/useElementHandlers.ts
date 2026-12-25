import type { KonvaEventObject } from "konva/lib/Node";
import { useMemo, useRef } from "react";
import { nextMusicCardStyle } from "../elements/musicCard/musicCardLayout";
import { endNodeGesture, startNodeGesture } from "../elements/nodeGesture";
import type { EditorElement } from "../model/types";
import { editorStore } from "../store/editorStore";
import { hideGuides, snapNodeToDocument } from "./guidesStore";

/**
 * Eventos de los elementos (solo en modo Texto): seleccionar, editar el texto
 * o abrir el panel de la notificación o del clima (tocar uno ya seleccionado
 * o doble clic), cambiar el estilo de la tarjeta de la canción (tocarla ya
 * seleccionada), arrastrar con imán a los bordes y al centro del documento,
 * y guardar en el historial al soltar.
 *
 * Devuelve siempre el mismo objeto (la escala de la vista se lee al arrastrar,
 * no al renderizar): así los nodos no se vuelven a renderizar en cada render
 * de la capa.
 */
export const useElementHandlers = () => {
  // ¿El elemento ya estaba seleccionado al apoyar el dedo? (tocar otra vez =
  // editarlo o cambiar el estilo de la tarjeta)
  const wasSelectedRef = useRef(false);

  return useMemo(
    () => ({
      forElement: (element: EditorElement) => {
        const { id } = element;
        const edit = () => {
          if (element.whatTask === "text") {
            editorStore.getState().startTextEditing(id);
          } else if (element.whatTask === "notification") {
            editorStore.getState().startNotificationEditing(id);
          } else if (element.whatTask === "weather") {
            editorStore.getState().startWeatherEditing();
          } else if (
            element.whatTask === "time" ||
            element.whatTask === "date"
          ) {
            editorStore.getState().startTimeDateEditing(id);
          }
        };
        const tapSelected = () => {
          if (!wasSelectedRef.current) return;
          if (element.whatTask === "musicCard") {
            editorStore
              .getState()
              .setMusicCardStyle(nextMusicCardStyle(element.style));
          } else {
            edit();
          }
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
          onDblClick: edit,
          onDblTap: edit,
          onDragStart: (event: KonvaEventObject<DragEvent>) => {
            startNodeGesture(event.target);
          },
          onDragMove: (event: KonvaEventObject<DragEvent>) => {
            snapNodeToDocument(event.target);
          },
          onDragEnd: (event: KonvaEventObject<DragEvent>) => {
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
