import {
  useMemo,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";
import type { VideoSource } from "../../../../editor/model/types";
import {
  MIN_VIDEO_AUDIO_SECONDS,
  audioInVideo,
  isShorterThanClip,
  slideAudio,
  trimAudioEnd,
  trimAudioStart,
  videoAudioEnd,
} from "../../../../editor/model/videoAudio";
import {
  MIN_VIDEO_CLIP_SECONDS,
  isWholeVideo,
  moveVideoClip,
  trimVideoEnd,
  trimVideoStart,
  untouchedVideoClip,
  videoClipEnd,
} from "../../../../editor/model/videoClip";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  selectAudio,
  selectVideoClip,
} from "../../../../editor/store/selectors";
import { formatSeconds, formatTime } from "../../../../lib/formatTime";
import { seekVideo, seekVideoNow } from "../../../../lib/seekVideo";
import { HANDLE_WIDTH } from "../../constants/timeline";
import { useBlockBackSwipe } from "../../hooks/useBlockBackSwipe";
import { useTimelineDrag, type DragTarget } from "../../hooks/useTimelineDrag";
import { useVideoPlayback } from "../../hooks/useVideoPlayback";
import {
  selectStrip,
  useSelectedStrip,
  type StripName,
} from "../../stores/selectedStripStore";
import { framePosition } from "../../utils/framePosition";
import { secondsSliderProps } from "../../utils/sliderProps";
import { showAudio, showVideoClip } from "../../utils/timelineEdits";
import AudioStrip from "../AudioStrip/AudioStrip";
import VideoStrip from "../VideoStrip/VideoStrip";
import styles from "./PlayerTimeline.module.css";

/** Lo que mueve un asa cada flecha, en segundos. */
const TRIM_STEP_SECONDS = 0.1;
/** Lo que mueve la onda cada flecha, en segundos. */
const SLIDE_STEP_SECONDS = 1;
/** Cuántas flechas hacen falta para que la línea recorra el video. */
const SEEK_STEPS = 200;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * La línea de tiempo de la sección Reproductor: la barra del video, la de su
 * audio, si lo tiene, y una sola línea que cruza las dos. Van a la misma
 * escala: lo que hay bajo la línea es lo que se ve y lo que suena.
 *
 * - **Tocar una barra** la selecciona: solo entonces tiene asas. Tocarla otra
 *   vez, o tocar fuera de las dos, la suelta. El video no se mueve.
 * - **La línea** se arrastra desde ella misma o desde una barra sin seleccionar.
 * - **Las asas** cambian el inicio y el final; mientras tanto, el lienzo muestra
 *   el fotograma de ese borde.
 * - **Arrastrar la barra del video seleccionada** mueve el trozo; con el video
 *   sin recortar no hay trozo que mover, y mueve la línea. **Arrastrar la onda**
 *   cambia qué parte de la canción suena (ver `slideAudio`).
 *
 * Las dos barras juntas miden siempre lo mismo: el video se ajusta encima de
 * ellas, y cambiaría de tamaño al seleccionar.
 *
 * Con el teclado, Enter selecciona una barra, Escape la suelta, y lo demás son
 * sliders. El trozo y el audio son del documento: cada arrastre es un paso que
 * se puede deshacer.
 */
const PlayerTimeline = ({ video }: { video: VideoSource }) => {
  const { element, duration } = video;
  const lanesRef = useRef<HTMLDivElement>(null);
  useBlockBackSwipe(lanesRef);
  const { currentTime } = useVideoPlayback(element);
  const clip = useEditorStore(selectVideoClip) ?? untouchedVideoClip(duration);
  const documentAudio = useEditorStore(selectAudio);
  const audio = useMemo(
    () => documentAudio && audioInVideo(documentAudio, clip),
    [documentAudio, clip]
  );
  const selectedStrip = useSelectedStrip();

  /** Dónde está la parte de las barras que ocupa el video. */
  const trackRect = () => {
    const { left = 0, width = 0 } =
      lanesRef.current?.getBoundingClientRect() ?? {};
    return {
      left: left + HANDLE_WIDTH,
      width: Math.max(1, width - 2 * HANDLE_WIDTH),
    };
  };
  const { view, startDrag, dragHandlers } = useTimelineDrag({
    video: element,
    toSeconds: (pixels) => (pixels / trackRect().width) * duration,
  });

  const { start } = clip;
  const end = videoClipEnd(clip);
  const isTrimmed = !isWholeVideo(clip, duration);
  const seconds = clamp(view?.seconds ?? currentTime, start, end);

  /** El segundo del trozo más cercano a ese punto de la pantalla. */
  const secondsAt = (clientX: number) => {
    const { left, width } = trackRect();
    return clamp(((clientX - left) / width) * duration, start, end);
  };

  /** La barra que hay a esa altura: la línea está encima de las dos. */
  const stripAt = (clientY: number): StripName => {
    const videoStrip = lanesRef.current?.querySelector('[data-strip="video"]');
    const top = videoStrip?.getBoundingClientRect().top ?? 0;
    return audio && clientY < top ? "audio" : "video";
  };

  const toggleStrip = ({ clientY }: PointerEvent<HTMLElement>) => {
    const strip = stripAt(clientY);
    selectStrip(strip === selectedStrip ? null : strip);
  };

  /**
   * Con el teclado, el foco sigue en la barra que se selecciona o se suelta: en
   * su primer slider o en su botón.
   */
  const setSelectedWithFocus = (strip: StripName, isSelected: boolean) => {
    flushSync(() => selectStrip(isSelected ? strip : null));
    lanesRef.current
      ?.querySelector<HTMLElement>(
        `[data-strip="${strip}"] :is([role="slider"], button)`
      )
      ?.focus();
  };

  /** Con el foco fuera de la barra, lo hace el atajo de la app. */
  const deselectOnEscape = (event: KeyboardEvent<HTMLElement>) => {
    const isInSelected = (event.target as Element).closest("[data-selected]");
    if (event.key !== "Escape" || !selectedStrip || !isInSelected) return;
    event.preventDefault();
    setSelectedWithFocus(selectedStrip, false);
  };

  const playheadDrag = (from: number): DragTarget => ({
    move: (moved) => {
      const target = clamp(from + moved, start, end);
      seekVideo(element, target);
      return target;
    },
    keepsPlaying: true,
    isPlayhead: true,
    onTap: toggleStrip,
  });

  /** La línea salta hasta el dedo y lo sigue. */
  const startPlayheadDrag = (event: PointerEvent<HTMLElement>) =>
    startDrag(event, playheadDrag(secondsAt(event.clientX)));

  const startClipDrag = (event: PointerEvent<HTMLElement>) =>
    startDrag(event, {
      move: (moved) =>
        showVideoClip(
          video,
          moveVideoClip(clip, start + moved, duration),
          "whole"
        ),
      onTap: toggleStrip,
    });

  const minLength = Math.min(MIN_VIDEO_CLIP_SECONDS, duration);
  const moveVideoStart = (to: number) =>
    showVideoClip(video, trimVideoStart(clip, to), "start");
  const moveVideoEnd = (to: number) =>
    showVideoClip(video, trimVideoEnd(clip, to, duration), "end");

  const audioStrip = () => {
    if (!audio) return null;
    const { startsAt } = audio;
    const audioEnd = videoAudioEnd(audio);
    const minAudio = Math.min(MIN_VIDEO_AUDIO_SECONDS, audio.length);
    const isShort = isShorterThanClip(audio, clip);
    const moveStart = (to: number) =>
      showAudio(video, trimAudioStart(audio, clip, to), "start");
    const moveEnd = (to: number) =>
      showAudio(video, trimAudioEnd(audio, clip, to), "end");
    const slide = (moved: number) =>
      showAudio(video, slideAudio(audio, clip, moved), "whole");
    return (
      <AudioStrip
        audio={audio}
        videoDuration={duration}
        isSelected={selectedStrip === "audio"}
        wave={
          isShort
            ? {
                label: "Momento del audio",
                value: startsAt,
                min: start,
                max: end - audio.length,
                step: SLIDE_STEP_SECONDS,
                onMove: (to) => slide(to - startsAt),
              }
            : {
                label: "Parte del audio",
                value: audio.start,
                min: 0,
                max: audio.duration - audio.length,
                step: SLIDE_STEP_SECONDS,
                // Llevar la onda a la izquierda es adelantar la canción.
                onMove: (to) => slide(audio.start - to),
                valueText: `De ${formatTime(audio.start)} a ${formatTime(audio.start + audio.length)}`,
              }
        }
        start={{
          label: "Inicio del audio",
          value: startsAt,
          min: Math.max(start, startsAt - audio.start),
          max: audioEnd - minAudio,
          step: TRIM_STEP_SECONDS,
          onMove: moveStart,
          onPointerDown: (event) =>
            startDrag(event, {
              move: (moved) => moveStart(startsAt + moved),
              keepsPlaying: true,
            }),
        }}
        end={{
          label: "Final del audio",
          value: audioEnd,
          min: startsAt + minAudio,
          max: Math.min(end, startsAt + audio.duration - audio.start),
          step: TRIM_STEP_SECONDS,
          onMove: moveEnd,
          onPointerDown: (event) =>
            startDrag(event, {
              move: (moved) => moveEnd(audioEnd + moved),
              restAt: startsAt,
              keepsPlaying: true,
            }),
        }}
        onPointerDown={
          selectedStrip === "audio"
            ? (event) =>
                startDrag(event, {
                  move: slide,
                  keepsPlaying: true,
                  onTap: toggleStrip,
                })
            : startPlayheadDrag
        }
        onSelect={() => setSelectedWithFocus("audio", true)}
      />
    );
  };

  return (
    <div
      className={styles.timeline}
      role="group"
      aria-label="Reproducción del video"
      // Lo que no es una barra: tocarlo suelta la seleccionada.
      onPointerDown={(event) =>
        startDrag(event, { onTap: () => selectStrip(null) })
      }
      onKeyDown={deselectOnEscape}
      {...dragHandlers}
    >
      <div
        ref={lanesRef}
        className={styles.lanes}
        style={
          {
            "--handle-width": `${HANDLE_WIDTH}px`,
            "--at": seconds / duration,
            ...framePosition(start / duration, end / duration),
          } as CSSProperties
        }
      >
        <div
          className={styles.playhead}
          {...secondsSliderProps({
            label: "Momento del video",
            value: seconds,
            min: start,
            max: end,
            step: Math.max(1 / 30, duration / SEEK_STEPS),
            onMove: (to) => seekVideoNow(element, clamp(to, start, end)),
          })}
          onPointerDown={(event) => startDrag(event, playheadDrag(seconds))}
        />
        {audioStrip()}
        <VideoStrip
          video={video}
          clip={clip}
          isSelected={selectedStrip === "video"}
          isCompact={selectedStrip === "audio"}
          isTrimmed={isTrimmed}
          start={{
            label: "Inicio del video",
            value: start,
            min: 0,
            max: end - minLength,
            step: TRIM_STEP_SECONDS,
            onMove: moveVideoStart,
            onPointerDown: (event) =>
              startDrag(event, {
                move: (moved) => moveVideoStart(start + moved),
              }),
          }}
          end={{
            label: "Final del video",
            value: end,
            min: start + minLength,
            max: duration,
            step: TRIM_STEP_SECONDS,
            onMove: moveVideoEnd,
            onPointerDown: (event) =>
              startDrag(event, {
                move: (moved) => moveVideoEnd(end + moved),
                // Es lo que se verá al reproducir.
                restAt: start,
              }),
          }}
          onPointerDown={
            selectedStrip === "video" && isTrimmed
              ? startClipDrag
              : startPlayheadDrag
          }
          onSelect={() => setSelectedWithFocus("video", true)}
        />
      </div>
      {/* El lector de pantalla ya lee los tiempos en los sliders. */}
      <p className={styles.times} aria-hidden="true">
        {view?.isPlayhead ? (
          formatTime(seconds)
        ) : audio && selectedStrip === "audio" ? (
          <>
            Audio: {formatTime(audio.start)} –{" "}
            {formatTime(audio.start + audio.length)}{" "}
            <span className={styles.length}>
              · {formatSeconds(audio.length)}
            </span>
          </>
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

export default PlayerTimeline;
