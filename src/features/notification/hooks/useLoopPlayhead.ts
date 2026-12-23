import { useEffect, useEffectEvent, type RefObject } from "react";
import { onAnimationTick } from "../../../editor/stage/animationClock";
import { notificationViewNow } from "../../../editor/stage/notificationClock";
import { editorStore } from "../../../editor/store/editorStore";

/**
 * Mueve la raya `head` al punto que se ve de la notificación `id` mientras se
 * repite en el lienzo: `percentAt` dice dónde va (en %) cada segundo de su
 * animación (null: no está en la barra, como en la pausa entre vueltas, y
 * se esconde).
 */
export const useLoopPlayhead = (
  head: RefObject<HTMLElement | null>,
  id: string,
  percentAt: (seconds: number) => number | null
) => {
  const percentAtNow = useEffectEvent(percentAt);
  useEffect(
    () =>
      onAnimationTick(null, () => {
        const element = head.current;
        if (!element) return;
        const view = notificationViewNow(editorStore.getState());
        const percent = view?.id === id ? percentAtNow(view.seconds) : null;
        element.hidden = percent === null;
        if (percent !== null) element.style.left = `${percent}%`;
      }),
    [head, id]
  );
};
