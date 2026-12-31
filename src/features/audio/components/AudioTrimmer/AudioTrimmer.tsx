import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { handleStepKeys } from "../../../../components/ui/sliderKeys";
import {
  MIN_CLIP_SECONDS,
  MAX_CLIP_SECONDS,
  isWholeAudio,
  moveClip,
  resizeClip,
} from "../../../../editor/model/audioClip";
import type { AudioClip } from "../../../../editor/model/types";
import { editorStore } from "../../../../editor/store/editorStore";
import { useResizeObserver } from "../../../../hooks/useResizeObserver";
import { formatTime } from "../../../../lib/formatTime";
import { TAP_TOLERANCE } from "../../../../lib/tapTolerance";
import {
  previewHead,
  resetPreview,
  seekPreview,
  unlockPreview,
  usePreviewStatus,
} from "../../utils/audioPreview";
import {
  MAX_WINDOW_WIDTH,
  drawTrimmer,
  readWaveColors,
  trimmerScale,
  type WaveColors,
} from "../../utils/waveformDrawing";
import styles from "./AudioTrimmer.module.css";

/** Dónde empieza la ventana: a la izquierda, con onda a la vista a su lado. */
const WINDOW_LEFT_RATIO = 0.165;
/** Ancho del asa que cambia la duración (el área que se toca). */
const HANDLE_WIDTH = 44;
/**
 * Ancho del área que se toca para mover la línea de lo que suena. Menor que
 * la del asa: a su lado hay que poder arrastrar la onda.
 */
const PLAYHEAD_WIDTH = 32;
/**
 * Al soltar la onda sigue deslizándose y frena poco a poco, como en
 * Instagram: recorre `velocidad × GLIDE_MS` y tarda unas 5 veces eso.
 */
const GLIDE_MS = 325;
/** Más despacio que esto (px/ms) al soltar, no se desliza. */
const MIN_GLIDE_SPEED = 0.1;
/** Los movimientos del dedo con los que se calcula la velocidad al soltar. */
const VELOCITY_WINDOW_MS = 80;

const START_MERGE_KEY = "audio-start";
const LENGTH_MERGE_KEY = "audio-length";

interface Drag {
  kind: "start" | "length" | "playhead";
  pointerId: number;
  x: number;
  value: number;
  /** Si no llega a moverse, es un toque. */
  hasMoved: boolean;
  moves: { time: number; x: number }[];
}

interface Glide {
  from: number;
  to: number;
  startedAt: number;
}

const glideProgress = (glide: Glide, now: number) =>
  1 - Math.exp(-(now - glide.startedAt) / GLIDE_MS);

export interface AudioTrimmerProps {
  audio: AudioClip;
  peaks: Float32Array | null;
  /** Al empezar y al terminar de mover el trozo (mientras tanto, no suena). */
  onAdjustingChange: (isAdjusting: boolean) => void;
}

/**
 * El recortador: una ventana fija con el trozo elegido y la onda del audio
 * debajo. Se arrastra la onda para elegir dónde empieza el trozo y el asa de
 * la derecha cambia su duración, de segundo en segundo. La línea azul, que
 * marca lo que suena, se arrastra para ir a otro momento del trozo; un toque
 * dentro de la ventana la lleva ahí. Con teclado, son tres sliders: las flechas mueven 1 s y Mayús o RePág/AvPág, 10 s.
 *
 * Se dibuja en un canvas: una canción de 20 min tiene 2400 barras. Un audio
 * de 15 s o menos se ve entero y no se puede recortar.
 */
const AudioTrimmer = ({
  audio,
  peaks,
  onAdjustingChange,
}: AudioTrimmerProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const colorsRef = useRef<WaveColors | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [dragKind, setDragKind] = useState<Drag["kind"] | null>(null);
  /** Dónde está la línea mientras se arrastra: el sonido salta al soltarla. */
  const [seekSeconds, setSeekSeconds] = useState<number | null>(null);
  const [glide, setGlide] = useState<Glide | null>(null);
  const [now, setNow] = useState(0);
  const status = usePreviewStatus();
  const isWhole = isWholeAudio(audio.duration);

  useResizeObserver(canvasRef, ({ contentRect }) => {
    if (canvasRef.current)
      colorsRef.current = readWaveColors(canvasRef.current);
    setSize({ width: contentRect.width, height: contentRect.height });
  });

  const scale = isWhole
    ? size.width / Math.max(audio.duration, 0.01)
    : trimmerScale(audio.duration);
  const windowWidth = audio.length * scale;
  const windowLeft = isWhole
    ? 0
    : Math.max(
        0,
        Math.min(
          Math.round(size.width * WINDOW_LEFT_RATIO),
          size.width - MAX_WINDOW_WIDTH - HANDLE_WIDTH / 2
        )
      );
  const shownStart = glide
    ? glide.from + (glide.to - glide.from) * glideProgress(glide, now)
    : audio.start;
  const isAdjusting =
    dragKind === "start" || dragKind === "length" || glide !== null;
  const isPlaying = status === "playing" && !isAdjusting;
  const playhead = isAdjusting ? null : (seekSeconds ?? previewHead());
  // Al final del trozo, el área de la línea deja libre la del asa (y sin asa,
  // no se sale del panel).
  const playheadMaxCenter =
    windowLeft +
    windowWidth -
    (isWhole ? 0 : HANDLE_WIDTH / 2) -
    PLAYHEAD_WIDTH / 2;

  const draw = () => {
    const canvas = canvasRef.current;
    const colors = colorsRef.current;
    if (!canvas || !colors || size.width === 0) return;
    drawTrimmer(
      canvas,
      colors,
      { width: size.width, height: size.height, windowLeft, scale },
      {
        peaks,
        duration: audio.duration,
        start: shownStart,
        length: audio.length,
        playhead,
      }
    );
  };
  useLayoutEffect(draw);

  // Mientras suena (o se desliza), se redibuja en cada fotograma.
  useEffect(() => {
    if (!isPlaying && !glide) return;
    let frame = requestAnimationFrame(function tick(time) {
      setNow(time);
      if (glide && glideProgress(glide, time) > 0.995) {
        setGlide(null);
        onAdjustingChange(false);
        return;
      }
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, glide, onAdjustingChange]);

  const setAudio = (next: AudioClip, mergeKey: string) =>
    editorStore.getState().setAudio(next, mergeKey);

  const seekTo = (seconds: number) => {
    seekPreview(audio, Math.min(audio.length, Math.max(0, seconds)));
    // En pausa no hay otro cambio que mueva la línea: se redibuja aquí.
    setNow(performance.now());
  };

  /** El segundo del trozo que hay en ese punto de la pantalla. */
  const secondsAt = (clientX: number) => {
    const left = canvasRef.current?.getBoundingClientRect().left ?? 0;
    return (clientX - left - windowLeft) / scale;
  };

  const startDrag = (
    event: PointerEvent<HTMLElement>,
    kind: Drag["kind"],
    value: number
  ) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      kind,
      pointerId: event.pointerId,
      x: event.clientX,
      value,
      hasMoved: false,
      moves: [{ time: event.timeStamp, x: event.clientX }],
    };
    if (kind === "playhead") return;
    unlockPreview();
    // Tocar la onda mientras se desliza la para: no es un toque para saltar.
    if (glide) beginDrag(dragRef.current);
  };

  /** El dedo ya se mueve: hasta aquí podía ser un toque, y seguía sonando. */
  const beginDrag = (drag: Drag) => {
    drag.hasMoved = true;
    setDragKind(drag.kind);
    if (drag.kind === "playhead") return;
    resetPreview();
    setGlide(null);
    onAdjustingChange(true);
  };

  /** Dónde queda la línea con el dedo en ese punto, sin salirse del trozo. */
  const draggedPlayhead = (drag: Drag, clientX: number) =>
    Math.min(
      audio.length,
      Math.max(0, drag.value + (clientX - drag.x) / scale)
    );

  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.hasMoved) {
      if (Math.abs(event.clientX - drag.x) <= TAP_TOLERANCE) return;
      beginDrag(drag);
    }
    const seconds = (event.clientX - drag.x) / scale;
    drag.moves = [
      ...drag.moves.filter(
        ({ time }) => event.timeStamp - time < VELOCITY_WINDOW_MS
      ),
      { time: event.timeStamp, x: event.clientX },
    ];
    if (drag.kind === "playhead") {
      setSeekSeconds(draggedPlayhead(drag, event.clientX));
    } else if (drag.kind === "start") {
      setAudio(moveClip(audio, drag.value - seconds), START_MERGE_KEY);
    } else {
      setAudio(
        resizeClip(audio, Math.round(drag.value + seconds)),
        LENGTH_MERGE_KEY
      );
    }
  };

  /** La velocidad del dedo al soltar, en px/ms (0 si ya se había parado). */
  const releaseSpeed = (drag: Drag, releasedAt: number) => {
    const [first] = drag.moves;
    const last = drag.moves[drag.moves.length - 1];
    const time = last.time - first.time;
    if (releasedAt - last.time > VELOCITY_WINDOW_MS || time <= 0) return 0;
    return (last.x - first.x) / time;
  };

  const endDrag = (event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragKind(null);
    setSeekSeconds(null);
    if (!drag.hasMoved) {
      if (event.type !== "pointerup") return;
      const seconds = secondsAt(event.clientX);
      const isInWindow = seconds >= 0 && seconds <= audio.length;
      // Fuera de la ventana no hay adónde saltar: el trozo vuelve a empezar.
      seekTo(isInWindow ? seconds : 0);
      return;
    }
    if (drag.kind === "playhead") {
      if (event.type === "pointerup") {
        seekTo(draggedPlayhead(drag, event.clientX));
      }
      return;
    }
    const speed =
      event.type === "pointerup" ? releaseSpeed(drag, event.timeStamp) : 0;
    if (drag.kind === "start" && Math.abs(speed) > MIN_GLIDE_SPEED) {
      // El sitio final va ya al documento, en el mismo paso del arrastre
      // (antes de que el `pointerup` llegue a `window` y lo cierre); la onda
      // llega a él deslizándose.
      const target = moveClip(audio, audio.start - (speed * GLIDE_MS) / scale);
      setAudio(target, START_MERGE_KEY);
      setGlide({
        from: audio.start,
        to: target.start,
        startedAt: performance.now(),
      });
      return;
    }
    onAdjustingChange(false);
  };

  const onStartKeyDown = (event: KeyboardEvent) => {
    unlockPreview();
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const start = event.key === "Home" ? 0 : audio.duration;
      setAudio(moveClip(audio, start), START_MERGE_KEY);
      return;
    }
    handleStepKeys(event, (steps) =>
      setAudio(moveClip(audio, audio.start + steps), START_MERGE_KEY)
    );
  };

  const onLengthKeyDown = (event: KeyboardEvent) => {
    unlockPreview();
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const length = event.key === "Home" ? MIN_CLIP_SECONDS : MAX_CLIP_SECONDS;
      setAudio(resizeClip(audio, length), LENGTH_MERGE_KEY);
      return;
    }
    handleStepKeys(event, (steps) =>
      setAudio(resizeClip(audio, audio.length + steps), LENGTH_MERGE_KEY)
    );
  };

  const onPlayheadKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      seekTo(event.key === "Home" ? 0 : audio.length);
      return;
    }
    handleStepKeys(event, (steps) => seekTo((previewHead() ?? 0) + steps));
  };

  const end = shownStart + audio.length;
  const range = `${formatTime(shownStart)} – ${formatTime(end)}`;
  const seconds = Math.round(audio.length);
  const maxLength = Math.round(
    Math.min(MAX_CLIP_SECONDS, audio.duration - audio.start)
  );

  return (
    <div className={styles.trimmer}>
      <div className={styles.strip}>
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
        {isWhole ? (
          playhead !== null && (
            <div
              className={styles.seekArea}
              onPointerDown={(event) =>
                startDrag(event, "playhead", secondsAt(event.clientX))
              }
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            />
          )
        ) : (
          <div
            className={styles.wave}
            role="slider"
            tabIndex={0}
            aria-label="Inicio del trozo"
            aria-orientation="horizontal"
            aria-valuemin={0}
            aria-valuemax={Math.round(audio.duration - audio.length)}
            aria-valuenow={Math.round(audio.start)}
            aria-valuetext={`De ${formatTime(audio.start)} a ${formatTime(audio.start + audio.length)}`}
            onPointerDown={(event) => startDrag(event, "start", audio.start)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={onStartKeyDown}
          />
        )}
        {playhead !== null && (
          <div
            className={styles.playhead}
            style={{
              width: PLAYHEAD_WIDTH,
              left:
                Math.min(playheadMaxCenter, windowLeft + playhead * scale) -
                PLAYHEAD_WIDTH / 2,
            }}
            role="slider"
            tabIndex={0}
            aria-label="Momento que suena"
            aria-orientation="horizontal"
            aria-valuemin={0}
            aria-valuemax={seconds}
            aria-valuenow={Math.round(playhead)}
            aria-valuetext={formatTime(audio.start + playhead)}
            onPointerDown={(event) => startDrag(event, "playhead", playhead)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={onPlayheadKeyDown}
          />
        )}
        {!isWhole && (
          <div
            className={styles.handle}
            style={{ left: windowLeft + windowWidth - HANDLE_WIDTH / 2 }}
            role="slider"
            tabIndex={0}
            aria-label="Duración del trozo"
            aria-orientation="horizontal"
            aria-valuemin={MIN_CLIP_SECONDS}
            aria-valuemax={Math.max(MIN_CLIP_SECONDS, maxLength)}
            aria-valuenow={seconds}
            aria-valuetext={`${seconds} segundos`}
            onPointerDown={(event) => startDrag(event, "length", audio.length)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={onLengthKeyDown}
          >
            <span className={styles.grip} aria-hidden="true" />
          </div>
        )}
      </div>
      {/* Con los sliders, el lector ya lee los tiempos en ellos. */}
      <p className={styles.times} aria-hidden={!isWhole || undefined}>
        {seekSeconds === null ? (
          <>
            {range} <span className={styles.seconds}>· {seconds} s</span>
          </>
        ) : (
          formatTime(audio.start + seekSeconds)
        )}
      </p>
    </div>
  );
};

export default AudioTrimmer;
