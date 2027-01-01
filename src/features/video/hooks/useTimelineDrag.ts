import { useRef, useState, type PointerEvent } from "react";
import { seekVideoNow } from "../../../lib/seekVideo";
import { TAP_TOLERANCE } from "../../../lib/tapTolerance";
import { playVideo } from "../utils/playback";

/** Algo de la línea de tiempo que se arrastra. */
export interface DragTarget {
  /**
   * Lo lleva `moved` segundos más allá de donde estaba al empezar. Devuelve el
   * segundo del video que enseña. Sin él, solo se puede tocar.
   */
  move?: (moved: number) => number;
  /** A dónde va el video al soltar, si no se queda donde está. */
  restAt?: number;
  /** Si estaba en marcha, al soltar sigue. */
  keepsPlaying?: boolean;
  /** Es la línea: debajo se ve su momento en vez de los tiempos del trozo. */
  isPlayhead?: boolean;
  /** Un toque, sin arrastrar. */
  onTap?: (event: PointerEvent<HTMLElement>) => void;
}

interface Drag {
  target: DragTarget;
  pointerId: number;
  x: number;
  wasPlaying: boolean;
  /** A qué segundo ha llegado (null: no se ha movido y puede ser un toque). */
  reached: number | null;
}

interface Options {
  video: HTMLVideoElement;
  /** Cuántos segundos son esos píxeles. */
  toSeconds: (pixels: number) => number;
}

/** Arrastrar con el dedo o el ratón lo que hay en la línea de tiempo. */
export const useTimelineDrag = ({ video, toSeconds }: Options) => {
  const dragRef = useRef<Drag | null>(null);
  /** Lo que se ve mientras se arrastra: el video va un poco por detrás. */
  const [view, setView] = useState<{
    seconds: number;
    isPlayhead: boolean;
  } | null>(null);

  const startDrag = (event: PointerEvent<HTMLElement>, target: DragTarget) => {
    // Las asas están dentro de su barra, y las barras, de la línea de tiempo: el
    // toque es solo de lo de más adentro.
    event.stopPropagation();
    if (event.button !== 0 || dragRef.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      target,
      pointerId: event.pointerId,
      x: event.clientX,
      wasPlaying: !video.paused,
      reached: null,
    };
  };

  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag?.target.move || drag.pointerId !== event.pointerId) return;
    const distance = event.clientX - drag.x;
    if (drag.reached === null) {
      // Hasta aquí podía ser un toque, y el video seguía en marcha.
      if (Math.abs(distance) <= TAP_TOLERANCE) return;
      video.pause();
    }
    const seconds = drag.target.move(toSeconds(distance));
    drag.reached = seconds;
    setView({ seconds, isPlayhead: drag.target.isPlayhead ?? false });
  };

  const endDrag = (event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setView(null);
    const { target, reached, wasPlaying } = drag;
    if (reached === null) {
      if (event.type === "pointerup") target.onTap?.(event);
      return;
    }
    // Sin esperar turno: si no, la línea volvería un instante a donde iba el
    // video.
    seekVideoNow(video, target.restAt ?? reached);
    if (target.keepsPlaying && wasPlaying) playVideo(video);
  };

  return {
    view,
    startDrag,
    /** Van en el contenedor: los avisos de lo de dentro suben hasta él. */
    dragHandlers: {
      onPointerMove: moveDrag,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
    },
  };
};
