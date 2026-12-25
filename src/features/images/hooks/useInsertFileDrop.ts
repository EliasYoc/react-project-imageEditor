import { useEffect, type RefObject } from "react";
import type { Point } from "../../../editor/model/types";
import { getLocalPoint } from "../../../editor/engine/pointer";
import { screenToDocument } from "../../../editor/engine/viewport";
import { viewStore } from "../../../editor/stage/viewStore";
import { insertFiles } from "../utils/insertFiles";

/**
 * El punto del documento donde se soltó, si fue sobre el área del lienzo. Si
 * se soltó fuera (en la cabecera o en una barra), no hay punto: se inserta en
 * el centro de la vista.
 */
const dropPointInDocument = (
  event: DragEvent,
  stage: HTMLElement | null
): Point | undefined => {
  if (!stage) return undefined;
  const rect = stage.getBoundingClientRect();
  const point = getLocalPoint(event, rect);
  const isOnStage =
    point.x >= 0 &&
    point.y >= 0 &&
    point.x <= rect.width &&
    point.y <= rect.height;
  if (!isOnStage) return undefined;
  return screenToDocument(point, viewStore.getState().view);
};

/**
 * Con el editor abierto (`isEnabled`), soltar archivos sobre la ventana los
 * inserta como «Insertar archivos»: el primero donde se suelta y los demás en
 * cascada. Los que no se pueden insertar se avisan.
 *
 * `stageRef` es el área del lienzo: sus coordenadas son las de la vista.
 * Que el navegador no abra el archivo lo evita `usePreventFileDropNavigation`
 * (siempre activo); en el inicio, soltar una imagen la abre (`HomeScreen`).
 */
export const useInsertFileDrop = (
  stageRef: RefObject<HTMLElement | null>,
  isEnabled: boolean
) => {
  useEffect(() => {
    if (!isEnabled) return;
    const onDrop = (event: DragEvent) => {
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (files.length === 0) return;
      event.preventDefault();
      const start = dropPointInDocument(event, stageRef.current);
      void insertFiles(files, start);
    };
    window.addEventListener("drop", onDrop);
    return () => window.removeEventListener("drop", onDrop);
  }, [isEnabled, stageRef]);
};
