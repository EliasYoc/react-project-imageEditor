import { useEffect } from "react";
import { isFillAnimated } from "../engine/fill/isFillAnimated";
import type { Fill } from "../model/types";
import { useEditorStore } from "../store/editorStore";
import { selectAreAnimationsPlaying, selectVideo } from "../store/selectors";
import { onAnimationTick } from "./animationClock";
import type { BackgroundBlur } from "./backgroundBlur";

/**
 * Tiempo mínimo entre dos fotogramas del degradado animado en el lienzo: 30
 * por segundo. El movimiento es lento; a 60 se ve igual y gasta el doble.
 */
const MIN_FRAME_SECONDS = 1 / 30;

interface AnimatedBackdropOptions {
  fill: Fill | null;
  /** Repinta la capa de color como se ve a los `seconds` segundos (`useBackdropCanvas`). */
  paintFillAt: (seconds: number) => void;
  backgroundBlur: BackgroundBlur;
}

/**
 * Mueve en el lienzo un degradado de manchas animado, con el mismo reloj que
 * los GIFs (`onAnimationTick`): se para con sus pausas y, con un video de
 * fondo, sigue el tiempo del video, como en el MP4 exportado. Si el reloj
 * está parado, no repinta nada.
 */
export const useAnimatedBackdrop = ({
  fill,
  paintFillAt,
  backgroundBlur,
}: AnimatedBackdropOptions) => {
  const video = useEditorStore(selectVideo);
  const isPlaying = useEditorStore(selectAreAnimationsPlaying);
  const isAnimated = isFillAnimated(fill);

  useEffect(
    function followAnimationClock() {
      if (!isAnimated || !isPlaying) return;
      let paintedSeconds = Number.NaN;
      return onAnimationTick(video, (seconds) => {
        // Hacia atrás (el video saltó) también se repinta.
        if (Math.abs(seconds - paintedSeconds) < MIN_FRAME_SECONDS) return;
        paintedSeconds = seconds;
        paintFillAt(seconds);
        // El pincel de desenfoque desenfoca el fondo tal como se ve.
        backgroundBlur.invalidateBackground();
      });
    },
    [isAnimated, isPlaying, video, paintFillAt, backgroundBlur]
  );
};
