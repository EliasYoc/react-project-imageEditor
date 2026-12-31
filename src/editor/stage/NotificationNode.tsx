import type { Shape as KonvaShape } from "konva/lib/Shape";
import { memo, useLayoutEffect, useRef } from "react";
import { Shape } from "react-konva/lib/ReactKonvaCore";
import { isToastMoving, toastFrameAt } from "../../lib/canvasToast/toastFrames";
import { toastTiming } from "../../lib/canvasToast/toastTiming";
import {
  notificationNodeConfig,
  setNotificationSeconds,
} from "../elements/nodeConfig";
import { notificationLayout } from "../elements/notification/notificationPaint";
import type { NotificationElement } from "../model/types";
import { editorStore, useEditorStore } from "../store/editorStore";
import {
  selectAreAnimationsPlaying,
  selectNotifications,
  selectShownNotificationId,
  selectVideo,
} from "../store/selectors";
import { onAnimationTick } from "./animationClock";
import { useFontReady } from "./elementHooks";
import { notificationViewNow } from "./notificationClock";
import { useIsDocumentPreviewPlaying } from "./playbackClock";
import type { useElementHandlers } from "./useElementHandlers";

interface NotificationNodeProps {
  element: NotificationElement;
  isInteractive: boolean;
  handlers: ReturnType<typeof useElementHandlers>;
}

/** Las fuentes de la notificación (Rubik en los dos pesos) ya están. */
const useNotificationFonts = () => {
  const isBodyReady = useFontReady("rubik", 400);
  const isTitleReady = useFontReady("rubik", 600);
  return isBodyReady && isTitleReady;
};

/**
 * Si hace falta mirar el reloj en cada frame: con el panel abierto (la que se
 * edita se repite), en un video, con audio (puede sonar) o con el ▶ de la
 * barra. Si no, se ve la elegida quieta y basta con pintarla una vez.
 */
const useNeedsClock = () => {
  const isPreviewPlaying = useIsDocumentPreviewPlaying();
  const needsClock = useEditorStore(
    (state) =>
      selectAreAnimationsPlaying(state) &&
      (state.editingNotificationId !== null ||
        state.audio !== null ||
        selectVideo(state) !== null)
  );
  return needsClock || isPreviewPlaying;
};

/**
 * Una notificación en el lienzo. Solo se ve cuando le toca (ver
 * `notificationClock`), y entonces recibe los toques. Solo repinta su capa
 * mientras se mueve: quieta y abierta, no gasta.
 *
 * El nodo está desde el principio, aunque no se vea hasta tener su fuente:
 * el marco de selección se engancha a él al ponerla.
 */
export const NotificationNode = memo(function NotificationNode({
  element,
  isInteractive,
  handlers,
}: NotificationNodeProps) {
  const areFontsReady = useNotificationFonts();
  const nodeRef = useRef<KonvaShape>(null);
  const needsClock = useNeedsClock();
  const isEditing = useEditorStore(
    (state) => state.editingNotificationId !== null
  );
  const video = useEditorStore(selectVideo);
  // Al cambiar la elegida o las demás (sus tiempos), se mira de nuevo cuál se ve.
  const shownId = useEditorStore(selectShownNotificationId);
  const notifications = useEditorStore(selectNotifications);

  // Medir es barato (unas pocas palabras). Mientras carga la fuente se mide
  // con la de reserva y no se ve; al llegar, se renderiza de nuevo y se mide
  // bien.
  const config = notificationNodeConfig(element, notificationLayout(element));

  // Antes de que Konva pinte (`batchDraw` espera al siguiente frame): así
  // no se ve ni un frame en el estado anterior.
  useLayoutEffect(() => {
    const node = nodeRef.current;
    if (!node) return;
    const timing = toastTiming(element);
    let lastPainted: string | null = null;
    const show = () => {
      const view = notificationViewNow(editorStore.getState());
      const seconds =
        areFontsReady && view?.id === element.id ? view.seconds : null;
      const isVisible =
        seconds !== null && toastFrameAt(seconds, timing).isVisible;
      // Quieta, se ve igual en todos los frames: se pinta una vez.
      const painted = !isVisible
        ? "hidden"
        : isToastMoving(seconds, timing)
          ? String(seconds)
          : "rest";
      if (painted === lastPainted) return;
      lastPainted = painted;
      setNotificationSeconds(node, seconds ?? 0);
      node.visible(isVisible);
      node.getLayer()?.batchDraw();
    };
    if (!needsClock) {
      show();
      return;
    }
    // La que se edita se repite con el reloj de la página, también en un
    // video (que está en pausa con el panel abierto).
    return onAnimationTick(isEditing ? null : video, show);
  }, [
    element,
    areFontsReady,
    needsClock,
    isEditing,
    video,
    shownId,
    notifications,
  ]);

  return (
    <Shape
      ref={nodeRef}
      {...config}
      draggable={isInteractive}
      {...handlers.forElement(element)}
    />
  );
});
