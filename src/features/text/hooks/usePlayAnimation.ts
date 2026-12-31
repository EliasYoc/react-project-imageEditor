import { useEffect, useEffectEvent, useRef } from "react";
import {
  playTextEntrance,
  stopTextEntrance,
} from "../../../editor/stage/textEntranceClock";
import { SETTLE_MS } from "./useWheelRow";

/**
 * Hace entrar el texto con su animación al elegirla: enseguida al pulsarla
 * (`play`) y, al deslizar la fila, cuando se queda en una (`playWhenSettled`):
 * no se prepara una por cada opción que pasa.
 */
export const usePlayAnimation = (textId: string) => {
  const timerRef = useRef<number | undefined>(undefined);
  const cancel = () => window.clearTimeout(timerRef.current);
  const play = () => {
    cancel();
    playTextEntrance(textId);
  };

  const cancelOnClose = useEffectEvent(cancel);
  useEffect(
    function cancelPending() {
      return () => cancelOnClose();
    },
    [textId]
  );

  return {
    play,
    playWhenSettled: () => {
      cancel();
      // Si no, la nueva seguiría por donde iba la anterior.
      stopTextEntrance(textId);
      timerRef.current = window.setTimeout(play, SETTLE_MS);
    },
  };
};
