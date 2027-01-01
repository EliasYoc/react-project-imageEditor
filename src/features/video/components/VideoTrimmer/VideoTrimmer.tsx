import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { handleStepKeys } from "../../../../components/ui/sliderKeys";
import type { VideoClip, VideoSource } from "../../../../editor/model/types";
import {
  MIN_VIDEO_CLIP_SECONDS,
  isWholeVideo,
  moveVideoClip,
  trimVideoEnd,
  trimVideoStart,
  untouchedVideoClip,
  videoClipEnd,
} from "../../../../editor/model/videoClip";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectVideoClip } from "../../../../editor/store/selectors";
import {
  formatClock,
  formatSeconds,
  formatTime,
} from "../../../../lib/formatTime";
import { seekVideo, seekVideoNow } from "../../../../lib/seekVideo";
import { TAP_TOLERANCE } from "../../../../lib/tapTolerance";
import { useBlockBackSwipe } from "../../hooks/useBlockBackSwipe";
import { useVideoPlayback } from "../../hooks/useVideoPlayback";
import { playVideo } from "../../utils/playback";
import ThumbnailTrack from "../ThumbnailTrack/ThumbnailTrack";
import styles from "./VideoTrimmer.module.css";

/** Ancho de cada asa. El video se ve entre las dos. */
const HANDLE_WIDTH = 14;
/** Lo que mueve un asa cada flecha, en segundos (Mayús, diez veces más). */
const TRIM_STEP_SECONDS = 0.1;
/** Cuántas flechas hacen falta para que la línea recorra el video. */
const SEEK_STEPS = 200;

/** El inicio, el final, el trozo entero o la línea de lo que se ve. */
type DragKind = "start" | "end" | "clip" | "playhead";

interface Drag {
  kind: DragKind;
  pointerId: number;
  /** Dónde empezó, y cómo estaba todo entonces. */
  x: number;
  clip: VideoClip;
  seconds: number;
  wasPlaying: boolean;
  /** A dónde ha llegado (null: aún no se ha movido y puede ser un toque). */
  reached: number | null;
}

/** Lo que se ve mientras se arrastra: el video va un poco por detrás. */
interface DragView {
  kind: DragKind;
  seconds: number;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Los atributos de un slider que va por segundos. */
const sliderProps = (value: number, min: number, max: number) => ({
  role: "slider",
  tabIndex: 0,
  "aria-orientation": "horizontal" as const,
  "aria-valuemin": Number(min.toFixed(2)),
  "aria-valuemax": Number(max.toFixed(2)),
  "aria-valuenow": Number(value.toFixed(2)),
  "aria-valuetext": formatClock(value),
});

/**
 * La tira del video, en la sección Reproductor: sus miniaturas de lado a lado,
 * la píldora con el trozo elegido y la línea de lo que se ve.
 *
 * - Un toque lleva el video a ese momento, y la línea se arrastra.
 * - Las asas cambian el inicio y el final; mientras tanto, el lienzo muestra el
 *   fotograma de ese borde.
 * - Arrastrar la tira mueve el trozo, como en el audio; con el video sin
 *   recortar no hay trozo que mover, y mueve la línea.
 *
 * Con el teclado son tres sliders. El trozo es del documento
 * (`setVideoClip`): cada arrastre es un paso que se puede deshacer.
 */
const VideoTrimmer = ({ video }: { video: VideoSource }) => {
  const { element, duration } = video;
  const stripRef = useRef<HTMLDivElement>(null);
  useBlockBackSwipe(stripRef);
  const dragRef = useRef<Drag | null>(null);
  const [dragView, setDragView] = useState<DragView | null>(null);
  const { currentTime } = useVideoPlayback(element);
  const clip = useEditorStore(selectVideoClip) ?? untouchedVideoClip(duration);

  const { start } = clip;
  const end = videoClipEnd(clip);
  const isTrimmed = !isWholeVideo(clip, duration);
  const seconds = clamp(dragView?.seconds ?? currentTime, start, end);

  /** Dónde está la parte de la tira que ocupa el video. */
  const trackRect = () => {
    const { left = 0, width = 0 } =
      stripRef.current?.getBoundingClientRect() ?? {};
    return {
      left: left + HANDLE_WIDTH,
      width: Math.max(1, width - 2 * HANDLE_WIDTH),
    };
  };
  /** El segundo del trozo más cercano a ese punto de la pantalla. */
  const secondsAt = (clientX: number) => {
    const { left, width } = trackRect();
    return clamp(((clientX - left) / width) * duration, start, end);
  };

  /**
   * Cambia el trozo y enseña el fotograma del borde que se mueve. Devuelve de
   * qué segundo es.
   */
  const showClip = (next: VideoClip, kind: Exclude<DragKind, "playhead">) => {
    const edge = kind === "end" ? videoClipEnd(next) : next.start;
    element.pause();
    editorStore.getState().setVideoClip(next, `video-${kind}`);
    seekVideo(element, edge);
    return edge;
  };

  const startDrag = (
    event: PointerEvent<HTMLElement>,
    kind: DragKind,
    from: number
  ) => {
    // Las asas y la línea están dentro de la tira: su toque no es de ella.
    event.stopPropagation();
    if (event.button !== 0 || dragRef.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      kind,
      pointerId: event.pointerId,
      x: event.clientX,
      clip,
      seconds: from,
      wasPlaying: !element.paused,
      reached: null,
    };
  };

  /** Lleva a su nuevo sitio lo que se arrastra, y devuelve a qué segundo. */
  const applyDrag = (
    { kind, clip: from, seconds: at }: Drag,
    moved: number
  ) => {
    switch (kind) {
      case "start":
        return showClip(trimVideoStart(from, from.start + moved), kind);
      case "end":
        return showClip(
          trimVideoEnd(from, videoClipEnd(from) + moved, duration),
          kind
        );
      case "clip":
        return showClip(
          moveVideoClip(from, from.start + moved, duration),
          kind
        );
      case "playhead": {
        const target = clamp(at + moved, start, end);
        seekVideo(element, target);
        return target;
      }
    }
  };

  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const distance = event.clientX - drag.x;
    if (drag.reached === null) {
      // Hasta aquí podía ser un toque, y el video seguía en marcha.
      if (Math.abs(distance) <= TAP_TOLERANCE) return;
      element.pause();
    }
    const reached = applyDrag(drag, (distance / trackRect().width) * duration);
    drag.reached = reached;
    setDragView({ kind: drag.kind, seconds: reached });
  };

  const endDrag = (event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragView(null);
    const { kind, reached, wasPlaying } = drag;
    if (reached === null) {
      const isTap = event.type === "pointerup";
      if (isTap && (kind === "clip" || kind === "playhead")) {
        seekVideoNow(element, secondsAt(event.clientX));
      }
      return;
    }
    // Sin esperar turno: si no, la línea volvería un instante a donde iba el
    // video. Tras mover el final, vuelve al principio: es lo que se verá al
    // reproducir.
    seekVideoNow(element, kind === "end" ? start : reached);
    if (kind === "playhead" && wasPlaying) playVideo(element);
  };

  /** Las teclas de un slider: `move` recibe a qué segundo se quiere ir. */
  const keyProps = (
    value: number,
    step: number,
    move: (seconds: number) => void
  ) => ({
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        move(event.key === "Home" ? 0 : duration);
        return;
      }
      handleStepKeys(event, (steps) => move(value + steps * step));
    },
  });

  const minLength = Math.min(MIN_VIDEO_CLIP_SECONDS, duration);
  const position = {
    "--handle-width": `${HANDLE_WIDTH}px`,
    "--from": start / duration,
    "--to": end / duration,
    "--at": seconds / duration,
  } as CSSProperties;

  return (
    <div
      className={styles.trimmer}
      role="group"
      aria-label="Reproducción del video"
    >
      <div
        ref={stripRef}
        className={styles.strip}
        style={position}
        data-trimmed={isTrimmed || undefined}
        onPointerDown={(event) =>
          startDrag(
            event,
            isTrimmed ? "clip" : "playhead",
            secondsAt(event.clientX)
          )
        }
        // También los de las asas y la línea, que suben hasta aquí.
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <ThumbnailTrack video={video} />
        <div className={styles.shade} data-side="start" />
        <div className={styles.shade} data-side="end" />
        <div className={styles.frame} />
        <div
          className={styles.playhead}
          aria-label="Momento del video"
          {...sliderProps(seconds, start, end)}
          onPointerDown={(event) => startDrag(event, "playhead", seconds)}
          {...keyProps(seconds, Math.max(1 / 30, duration / SEEK_STEPS), (to) =>
            seekVideoNow(element, clamp(to, start, end))
          )}
        />
        <div
          className={styles.handle}
          data-side="start"
          aria-label="Inicio del video"
          {...sliderProps(start, 0, end - minLength)}
          onPointerDown={(event) => startDrag(event, "start", start)}
          {...keyProps(start, TRIM_STEP_SECONDS, (to) =>
            showClip(trimVideoStart(clip, to), "start")
          )}
        />
        <div
          className={styles.handle}
          data-side="end"
          aria-label="Final del video"
          {...sliderProps(end, start + minLength, duration)}
          onPointerDown={(event) => startDrag(event, "end", end)}
          {...keyProps(end, TRIM_STEP_SECONDS, (to) =>
            showClip(trimVideoEnd(clip, to, duration), "end")
          )}
        />
      </div>
      {/* El lector de pantalla ya lee los tiempos en los sliders. */}
      <p className={styles.times} aria-hidden="true">
        {dragView?.kind === "playhead" ? (
          formatTime(seconds)
        ) : (
          <>
            {formatTime(start)} – {formatTime(end)}{" "}
            <span className={styles.length}>
              · {formatSeconds(clip.length)}
            </span>
          </>
        )}
      </p>
    </div>
  );
};

export default VideoTrimmer;
