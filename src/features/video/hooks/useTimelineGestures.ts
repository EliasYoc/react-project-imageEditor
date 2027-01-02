import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from "react";
import {
  SCREEN_MAGNET,
  gestureDistance,
  pulledDistance,
} from "../../../editor/elements/magnet";
import type { Point } from "../../../editor/model/types";
import { clamp } from "../../../lib/clamp";
import {
  addFingerMove,
  flingDistance,
  flingProgress,
  type FingerMove,
} from "../../../lib/fling";
import { seekTarget, seekVideo, seekVideoNow } from "../../../lib/seekVideo";
import { TAP_TOLERANCE } from "../../../lib/tapTolerance";
import { HOLD_MS, HOLD_TOLERANCE } from "../constants/timeline";
import { playVideo } from "../utils/playback";
import type { SecondsSlider } from "../utils/sliderProps";
import type { TimelineView } from "../utils/timelineView";

/** Lo que hace el dedo, pasado el momento en el que podía ser un toque. */
export type TimelineGesture =
  /** Recorre el video: las barras se deslizan debajo de la línea. */
  | "scroll"
  /** Arrastra un asa. */
  | "trim"
  /** Arrastra lo que se mantuvo pulsado. */
  | "hold";

/** Lo que hay debajo del dedo. Sin nada de esto, solo se recorre el video. */
export interface GestureTarget {
  /** Un toque, sin arrastrar. */
  onTap?: () => void;
  /** Un asa: se arrastra en vez de recorrer el video. */
  handle?: SecondsSlider;
  /** Algo que se arrastra si antes se mantiene pulsado. */
  hold?: {
    onHold: () => void;
    /** Lo lleva `moved` segundos más allá de donde estaba al empezar. */
    move: (moved: number) => void;
  };
}

interface Drag {
  target: GestureTarget;
  pointerId: number;
  /** null: aún puede ser un toque. */
  gesture: TimelineGesture | null;
  startX: number;
  startNow: number;
  x: number;
  y: number;
  moves: FingerMove[];
  wasPlaying: boolean;
  /** El borde que se recorta está justo en la línea. */
  isAtLine: boolean;
  /**
   * Lo que se aparta el asa del dedo, en segundos: la que ya descansaba cerca
   * de la línea no salta a ella al agarrarla.
   */
  gripOffset: number;
  holdTimer?: ReturnType<typeof setTimeout>;
}

/** Dos dedos que se juntan o se separan. */
interface Pinch {
  /** Por su `pointerId`. */
  fingers: Map<number, Point>;
  /** Al empezar, o al poner o levantar un dedo. */
  startDistance: number;
  startScale: number;
}

/** Con los dedos más juntos que esto, en px, cualquier temblor ampliaría mucho. */
const MIN_PINCH_DISTANCE = 20;

/** Lo que separa a los dos primeros dedos, en px. */
const fingerDistance = ({ fingers }: Pinch) => {
  const [a, b] = fingers.values();
  const distance = b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  return Math.max(MIN_PINCH_DISTANCE, distance);
};

/** Sensibilidad de Ctrl + rueda, y del pellizco del trackpad. */
const WHEEL_ZOOM_SPEED = 0.004;
/**
 * A los lados de la pantalla, las barras siguen solas debajo del asa. Lo que
 * mide cada lado, como parte del ancho: el asa no llega al borde, y se ve lo que
 * se recorta.
 */
const EDGE_ZONE = 0.15;
/** Lo que avanzan con el dedo en el borde, en px por ms. */
const EDGE_SPEED = 2;
/** Tras un parón, no avanzan de golpe todo lo que no avanzaron. */
const MAX_FRAME_MS = 50;
/** Al soltar un asa, lo que tarda su borde en llegar a la línea, en ms. */
const SETTLE_MS = 220;

/** En Android se nota en el dedo; los demás no vibran. */
const vibrate = () => navigator.vibrate?.(12);

/**
 * Cuánto ha entrado el dedo en un lado de la pantalla, de 0 (nada) a 1 (está en
 * el borde). Las distancias son hasta el borde, en px. Si ya empezó dentro del
 * lado, se mide desde ahí: un asa que estaba cerca del borde se puede llevar
 * hacia dentro sin que las barras empujen en contra.
 */
const edgeProgress = (
  distance: number,
  startDistance: number,
  zoneWidth: number
) => {
  const from = Math.max(1, Math.min(startDistance, zoneWidth));
  return clamp(1 - distance / from, 0, 1);
};

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

interface Options {
  video: HTMLVideoElement;
  timeline: TimelineView;
  /** De dónde a dónde se puede recorrer: el trozo del video. */
  start: number;
  end: number;
  ref: RefObject<HTMLElement | null>;
}

/**
 * Los gestos de la línea de tiempo, con el dedo o el ratón:
 *
 * - **Arrastrar** recorre el video y, si se lanza, sigue y frena. La rueda
 *   también. El video se pausa, y la imagen va detrás (`seekVideo`).
 * - **Un asa** recorta. Las barras no se mueven, salvo que el dedo llegue al
 *   lado de la pantalla; al soltar, el borde va a la línea. Cerca de la línea,
 *   un imán la pega a ella: se corta justo donde se paró el video.
 * - **Mantener pulsado** arrastra lo que hay debajo; si el video estaba en
 *   marcha, al soltar sigue.
 * - **Pellizcar**, o Ctrl + rueda, acerca o aleja las barras. La línea se queda
 *   en el mismo segundo.
 *
 * No es el scroll del navegador: en iOS hay que cancelar el `touchstart` para
 * no cambiar de página (`useBlockBackSwipe`), y eso lo anula.
 */
export const useTimelineGestures = ({
  video,
  timeline,
  start,
  end,
  ref,
}: Options) => {
  const dragRef = useRef<Drag | null>(null);
  const pinchRef = useRef<Pinch | null>(null);
  /** El frame pedido mientras algo se mueve solo. */
  const motionRef = useRef<number | null>(null);
  const [gesture, setGesture] = useState<TimelineGesture | null>(null);
  const [isAtLine, setIsAtLine] = useState(false);

  /**
   * Llama a `step` en cada frame, con los ms que han pasado, hasta que dé falso.
   * Lo que cambie se pinta en ese mismo frame: las asas las mueve React, y los
   * canvas irían uno por detrás.
   */
  const animate = (step: (elapsed: number) => boolean) => {
    let startedAt: number | null = null;
    const tick = (time: number) => {
      startedAt ??= time;
      const goesOn = step(time - startedAt);
      motionRef.current = goesOn ? requestAnimationFrame(tick) : null;
      timeline.flush();
    };
    motionRef.current = requestAnimationFrame(tick);
  };

  const cancelMotion = () => {
    if (motionRef.current === null) return false;
    cancelAnimationFrame(motionRef.current);
    motionRef.current = null;
    return true;
  };

  /** Para lo que se mueve solo, ya en su sitio. Devuelve si algo se movía. */
  const stopMotion = () => {
    if (!cancelMotion()) return false;
    const now = seekTarget(video);
    timeline.setState({ now, followsVideo: true });
    seekVideoNow(video, now);
    return true;
  };

  /** Recorre el video hasta ese segundo. Devuelve falso si se sale del trozo. */
  const scrollTo = (seconds: number) => {
    const now = clamp(seconds, start, end);
    timeline.setState({ now });
    seekVideo(video, now);
    return now === seconds;
  };

  const fling = (distance: number) => {
    const { now: from, scale } = timeline.getState();
    animate((elapsed) => {
      const progress = flingProgress(elapsed);
      const isInside = scrollTo(from - (distance / scale) * progress);
      if (isInside && progress < 1) return true;
      seekVideoNow(video, timeline.getState().now);
      return false;
    });
  };

  /** Lleva a la línea el borde recortado, que es lo que enseña el video. */
  const settleAt = (seconds: number) => {
    seekVideoNow(video, seconds);
    if (window.matchMedia(REDUCED_MOTION_QUERY).matches) {
      timeline.setState({ now: seconds, followsVideo: true });
      return;
    }
    const distance = timeline.getState().now - seconds;
    animate((elapsed) => {
      const left = 1 - Math.min(1, elapsed / SETTLE_MS);
      timeline.setState({
        now: seconds + distance * left ** 3,
        followsVideo: left === 0,
      });
      return left > 0;
    });
  };

  /**
   * El segundo que queda a la distancia de la línea que dé `change`, en px, a
   * partir de la que tiene `seconds`.
   */
  const withLineDistance = (
    seconds: number,
    change: typeof pulledDistance | typeof gestureDistance
  ) => {
    const { now, scale } = timeline.getState();
    const distance = (seconds - now) * scale;
    const changed = change(Math.abs(distance), SCREEN_MAGNET);
    return now + (Math.sign(distance) * changed) / scale;
  };

  /** A dónde lleva el dedo el asa, aunque pase de sus topes y sin el imán. */
  const wantedEdge = (drag: Drag, handle: SecondsSlider) => {
    const { now, scale } = timeline.getState();
    const moved = (drag.x - drag.startX) / scale + now - drag.startNow;
    return handle.value + drag.gripOffset + moved;
  };

  const startTrim = (drag: Drag, handle: SecondsSlider) => {
    const grip = withLineDistance(handle.value, gestureDistance);
    drag.gripOffset = grip - handle.value;
    drag.isAtLine = grip === timeline.getState().now;
    setIsAtLine(drag.isAtLine);
    timeline.setState({ followsVideo: false });
    pushAtEdges(drag, handle);
  };

  const trim = (drag: Drag, handle: SecondsSlider) => {
    const pulled = withLineDistance(wantedEdge(drag, handle), pulledDistance);
    const seconds = clamp(pulled, handle.min, handle.max);
    handle.onMove(seconds);
    const isAtLineNow = seconds === timeline.getState().now;
    if (isAtLineNow && !drag.isAtLine) vibrate();
    drag.isAtLine = isAtLineNow;
    setIsAtLine(isAtLineNow);
  };

  /** A qué velocidad siguen las barras, en px por ms: negativa, a la izquierda. */
  const edgeSpeed = ({ x, startX }: Drag) => {
    const left = ref.current?.getBoundingClientRect().left ?? 0;
    const { width } = timeline.getState();
    const right = left + width;
    const zoneWidth = width * EDGE_ZONE;
    return (
      EDGE_SPEED *
      (edgeProgress(right - x, right - startX, zoneWidth) -
        edgeProgress(x - left, startX - left, zoneWidth))
    );
  };

  /** Con el asa en un lado de la pantalla, las barras siguen hasta su tope. */
  const pushAtEdges = (drag: Drag, handle: SecondsSlider) => {
    let last = 0;
    animate((elapsed) => {
      const { now, scale } = timeline.getState();
      const wanted = wantedEdge(drag, handle);
      const frameMs = Math.min(MAX_FRAME_MS, elapsed - last);
      last = elapsed;
      const moved = clamp(
        (edgeSpeed(drag) * frameMs) / scale,
        Math.min(0, handle.min - wanted),
        Math.max(0, handle.max - wanted)
      );
      if (moved !== 0) {
        timeline.setState({ now: now + moved });
        trim(drag, handle);
      }
      return true;
    });
  };

  const begin = (drag: Drag, next: TimelineGesture) => {
    clearTimeout(drag.holdTimer);
    drag.gesture = next;
    video.pause();
    // Si estaba en marcha, las barras avanzaron mientras podía ser un toque.
    drag.startNow = timeline.getState().now;
    setGesture(next);
  };

  /** Con otro dedo en las barras, o uno menos, se mide desde donde están. */
  const restartPinch = (pinch: Pinch) => {
    pinch.startDistance = fingerDistance(pinch);
    pinch.startScale = timeline.getState().scale;
  };

  /**
   * Otro dedo mientras uno ya toca las barras: pellizcan. Si ese uno recorta o
   * lleva la canción, no: pudo ser sin querer.
   */
  const addFinger = (event: PointerEvent<HTMLElement>, drag: Drag) => {
    if (drag.gesture === "trim" || drag.gesture === "hold") return;
    clearTimeout(drag.holdTimer);
    dragRef.current = null;
    setGesture(null);
    video.pause();
    seekVideoNow(video, timeline.getState().now);
    const pinch: Pinch = {
      fingers: new Map([
        [drag.pointerId, { x: drag.x, y: drag.y }],
        [event.pointerId, { x: event.clientX, y: event.clientY }],
      ]),
      startDistance: 0,
      startScale: 0,
    };
    restartPinch(pinch);
    pinchRef.current = pinch;
  };

  const movePinch = (event: PointerEvent<HTMLElement>, pinch: Pinch) => {
    if (!pinch.fingers.has(event.pointerId)) return;
    pinch.fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch.fingers.size < 2) return;
    const ratio = fingerDistance(pinch) / pinch.startDistance;
    timeline.zoomTo(pinch.startScale * ratio);
  };

  const startDrag = (
    event: PointerEvent<HTMLElement>,
    target: GestureTarget
  ) => {
    // Las asas están dentro de su barra, y las barras, de la línea de tiempo: el
    // toque es solo de lo de más adentro.
    event.stopPropagation();
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    if (pinchRef.current) {
      const { clientX: x, clientY: y } = event;
      pinchRef.current.fingers.set(event.pointerId, { x, y });
      restartPinch(pinchRef.current);
      return;
    }
    if (dragRef.current) {
      addFinger(event, dragRef.current);
      return;
    }
    // Tocar lo que se desliza lo para: no es un toque.
    const onTap = stopMotion() ? undefined : target.onTap;
    const drag: Drag = {
      target: { ...target, onTap },
      pointerId: event.pointerId,
      gesture: null,
      startX: event.clientX,
      startNow: timeline.getState().now,
      x: event.clientX,
      y: event.clientY,
      moves: [{ time: event.timeStamp, x: event.clientX }],
      wasPlaying: !video.paused,
      isAtLine: false,
      gripOffset: 0,
    };
    dragRef.current = drag;
    const { hold } = target;
    if (!hold) return;
    drag.holdTimer = setTimeout(() => {
      begin(drag, "hold");
      vibrate();
      hold.onHold();
    }, HOLD_MS);
  };

  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    if (pinchRef.current) {
      movePinch(event, pinchRef.current);
      return;
    }
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const { handle, hold } = drag.target;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.moves = addFingerMove(drag.moves, {
      time: event.timeStamp,
      x: event.clientX,
    });
    const distance = drag.x - drag.startX;
    if (!drag.gesture) {
      const tolerance = hold ? HOLD_TOLERANCE : TAP_TOLERANCE;
      if (Math.abs(distance) <= tolerance) return;
      begin(drag, handle ? "trim" : "scroll");
      if (handle) startTrim(drag, handle);
    }
    if (drag.gesture === "trim" && handle) trim(drag, handle);
    else {
      const moved = distance / timeline.getState().scale;
      if (drag.gesture === "hold") hold?.move(moved);
      else scrollTo(drag.startNow - moved);
    }
  };

  /** El dedo que queda no mueve nada: al levantar los dos, nunca van a la vez. */
  const removeFinger = (event: PointerEvent<HTMLElement>, pinch: Pinch) => {
    pinch.fingers.delete(event.pointerId);
    if (pinch.fingers.size === 0) pinchRef.current = null;
    else restartPinch(pinch);
  };

  const endDrag = (event: PointerEvent<HTMLElement>) => {
    if (pinchRef.current) {
      removeFinger(event, pinchRef.current);
      return;
    }
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    clearTimeout(drag.holdTimer);
    dragRef.current = null;
    setGesture(null);
    const isReleased = event.type === "pointerup";
    if (!drag.gesture) {
      if (isReleased) drag.target.onTap?.();
    } else if (drag.gesture === "trim") {
      cancelMotion();
      settleAt(seekTarget(video));
    } else if (drag.gesture === "scroll") {
      const distance = isReleased
        ? flingDistance(drag.moves, event.timeStamp)
        : 0;
      if (distance !== 0) fling(distance);
      else seekVideoNow(video, timeline.getState().now);
    } else if (drag.wasPlaying) {
      // El video no se ha movido: sigue, y se oye la parte nueva.
      playVideo(video);
    }
  };

  const onWheel = useEffectEvent((event: WheelEvent) => {
    // Sin esto, Ctrl + rueda haría zoom de toda la página.
    event.preventDefault();
    if (dragRef.current) return;
    const { deltaX, deltaY, deltaMode } = event;
    const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
    const pixels = deltaMode === WheelEvent.DOM_DELTA_LINE ? delta * 16 : delta;
    const { now, scale } = timeline.getState();
    // El pellizco del trackpad también llega como Ctrl + rueda.
    if (event.ctrlKey || event.metaKey) {
      timeline.zoomTo(scale * Math.exp(-pixels * WHEEL_ZOOM_SPEED));
      return;
    }
    stopMotion();
    video.pause();
    scrollTo(now + pixels / scale);
  });
  useEffect(
    function scrollWithWheel() {
      const element = ref.current;
      // React escucha la rueda como pasiva, y así no se puede cancelar.
      element?.addEventListener("wheel", onWheel, { passive: false });
      return () => element?.removeEventListener("wheel", onWheel);
    },
    [ref]
  );

  const onPlay = useEffectEvent(() => {
    if (!dragRef.current?.gesture) stopMotion();
  });
  useEffect(
    function stopWhenPlaying() {
      const stop = () => onPlay();
      video.addEventListener("play", stop);
      return () => video.removeEventListener("play", stop);
    },
    [video]
  );

  useEffect(function forgetOnUnmount() {
    return () => {
      clearTimeout(dragRef.current?.holdTimer);
      if (motionRef.current !== null) cancelAnimationFrame(motionRef.current);
    };
  }, []);

  return {
    gesture,
    /** El asa que se arrastra está justo en la línea. */
    isAtLine,
    startDrag,
    /** Con el teclado: salta a ese segundo del trozo. */
    jumpTo: (seconds: number) => {
      stopMotion();
      seekVideoNow(video, clamp(seconds, start, end));
    },
    /** Van en el contenedor: los avisos de lo de dentro suben hasta él. */
    dragHandlers: {
      onPointerMove: moveDrag,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
    },
  };
};
