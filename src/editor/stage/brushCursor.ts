import type { Group as KonvaGroup } from "konva/lib/Group";
import type { Circle as KonvaCircle } from "konva/lib/shapes/Circle";
import type { RefObject } from "react";
import type { Point } from "../model/types";
import { editorStore } from "../store/editorStore";
import { selectBrushPresetId, selectCurrentBrush } from "../store/selectors";
import { viewStore, visibleCenter } from "./viewStore";

/** Cuánto sigue en el centro del lienzo después de cambiar el tamaño. */
const PREVIEW_MS = 800;

/**
 * El círculo que enseña en el lienzo lo que mide el pincel:
 *
 * - sigue al ratón, o al lápiz en el aire. Si cambian el tamaño, el pincel o
 *   el zoom sin moverlo (con el teclado), se ajusta donde está;
 * - sin un puntero encima (con el dedo, o al usar la barra del tamaño), sale
 *   en el centro de lo que se ve mientras se cambia el tamaño: se queda hasta
 *   soltar la barra y un momento más.
 */
export const createBrushCursor = (groupRef: RefObject<KonvaGroup | null>) => {
  /** Dónde está el puntero al que sigue, o null si no hay ninguno encima. */
  let pointer: Point | null = null;
  let isPressed = false;
  let previewTimer = 0;

  const showAt = (point: Point) => {
    const group = groupRef.current;
    if (!group) return;
    const { size } = selectCurrentBrush(editorStore.getState());
    const radius = Math.max(1, (size / 2) * viewStore.getState().view.scale);
    group.position(point);
    for (const circle of group.getChildren()) {
      (circle as KonvaCircle).radius(radius);
    }
    group.visible(true);
    group.getLayer()?.batchDraw();
  };

  const hide = () => {
    clearTimeout(previewTimer);
    pointer = null;
    const group = groupRef.current;
    if (!group?.visible()) return;
    group.visible(false);
    group.getLayer()?.batchDraw();
  };

  const follow = (point: Point) => {
    clearTimeout(previewTimer);
    pointer = point;
    showAt(point);
  };

  const hidePreviewSoon = () => {
    clearTimeout(previewTimer);
    previewTimer = window.setTimeout(hide, PREVIEW_MS);
  };

  const preview = () => {
    showAt(visibleCenter(viewStore.getState()));
    if (!isPressed) hidePreviewSoon();
  };

  const onPress = () => {
    isPressed = true;
  };
  const onRelease = () => {
    isPressed = false;
    if (!pointer && groupRef.current?.visible()) hidePreviewSoon();
  };
  // En la ventana y antes que nadie: lo que se mantiene pulsado es la barra.
  const options = { capture: true };
  window.addEventListener("pointerdown", onPress, options);
  window.addEventListener("pointerup", onRelease, options);
  window.addEventListener("pointercancel", onRelease, options);

  const unsubscribeBrush = editorStore.subscribe((state, previous) => {
    const { size } = selectCurrentBrush(state);
    if (size === selectCurrentBrush(previous).size) return;
    if (pointer) showAt(pointer);
    // Otro pincel también trae otro tamaño, pero nadie lo está ajustando.
    else if (selectBrushPresetId(state) === selectBrushPresetId(previous)) {
      preview();
    }
  });
  const unsubscribeView = viewStore.subscribe(({ view }, previous) => {
    if (pointer && view.scale !== previous.view.scale) showAt(pointer);
  });

  return {
    follow,
    hide,
    stop: () => {
      hide();
      unsubscribeBrush();
      unsubscribeView();
      window.removeEventListener("pointerdown", onPress, options);
      window.removeEventListener("pointerup", onRelease, options);
      window.removeEventListener("pointercancel", onRelease, options);
    },
  };
};
