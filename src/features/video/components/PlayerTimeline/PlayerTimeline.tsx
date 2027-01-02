import { useMemo, useRef, type CSSProperties, type KeyboardEvent } from "react";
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
import { formatTime } from "../../../../lib/formatTime";
import {
  AUDIO_STRIP_HEIGHT,
  BAR_RADIUS,
  HANDLE_WIDTH,
  RULER_HEIGHT,
  VIDEO_STRIP_HEIGHT,
} from "../../constants/timeline";
import { useBlockBackSwipe } from "../../hooks/useBlockBackSwipe";
import {
  useTimelineGestures,
  type GestureTarget,
} from "../../hooks/useTimelineGestures";
import { useTimelineView } from "../../hooks/useTimelineView";
import {
  selectStrip,
  useSelectedStrip,
  type StripName,
} from "../../stores/selectedStripStore";
import { moveAudio, showAudio, showVideoClip } from "../../utils/timelineEdits";
import AudioStrip from "../AudioStrip/AudioStrip";
import Playhead from "../Playhead/Playhead";
import PlayerTimes from "../PlayerTimes/PlayerTimes";
import type { BarProps } from "../TimelineBar/TimelineBar";
import TimelineRuler from "../TimelineRuler/TimelineRuler";
import VideoStrip from "../VideoStrip/VideoStrip";
import styles from "./PlayerTimeline.module.css";

/** Lo que mueve un asa cada flecha, en segundos. */
const TRIM_STEP_SECONDS = 0.1;
/** Lo que mueve la onda cada flecha, en segundos. */
const SLIDE_STEP_SECONDS = 1;

const MEASURES = {
  "--handle-width": `${HANDLE_WIDTH}px`,
  "--ruler-height": `${RULER_HEIGHT}px`,
  "--video-strip-height": `${VIDEO_STRIP_HEIGHT}px`,
  "--audio-strip-height": `${AUDIO_STRIP_HEIGHT}px`,
  "--bar-radius": `${BAR_RADIUS}px`,
} as CSSProperties;

/**
 * La línea de tiempo de la sección Reproductor: los segundos, la barra del
 * video, la de su audio, si lo tiene, y una línea fija en el centro. Las barras
 * se deslizan por debajo: lo que hay bajo la línea es lo que se ve y lo que
 * suena.
 *
 * - **Arrastrar** recorre el video, también con la rueda. Al reproducir, las
 *   barras avanzan solas.
 * - **Tocar una barra** la selecciona: solo entonces tiene asas. Tocarla otra
 *   vez, o tocar fuera de las dos, la suelta. El video no se mueve.
 * - **Las asas** cambian el inicio y el final; mientras tanto, el lienzo muestra
 *   el fotograma de ese borde, y al soltar se queda en él.
 * - **Mantener pulsada la del audio** y arrastrar cambia qué parte de la canción
 *   suena (ver `slideAudio`). El video no se mueve.
 *
 * Mide siempre lo mismo de alto: el video se ajusta encima, y cambiaría de
 * tamaño al seleccionar.
 *
 * Con el teclado, Enter selecciona una barra, Escape la suelta, y lo demás son
 * sliders. El trozo y el audio son del documento: cada arrastre es un paso que
 * se puede deshacer.
 */
const PlayerTimeline = ({ video }: { video: VideoSource }) => {
  const { element, duration } = video;
  const timelineRef = useRef<HTMLDivElement>(null);
  useBlockBackSwipe(timelineRef);
  const timeline = useTimelineView(video, timelineRef);
  const clip = useEditorStore(selectVideoClip) ?? untouchedVideoClip(duration);
  const documentAudio = useEditorStore(selectAudio);
  const audio = useMemo(
    () => documentAudio && audioInVideo(documentAudio, clip),
    [documentAudio, clip]
  );
  const selectedStrip = useSelectedStrip();

  const { start } = clip;
  const end = videoClipEnd(clip);
  const { gesture, isAtLine, startDrag, jumpTo, dragHandlers } =
    useTimelineGestures({
      video: element,
      timeline,
      start,
      end,
      ref: timelineRef,
    });

  /**
   * Con el teclado, el foco sigue en la barra que se selecciona o se suelta: en
   * su primer slider o en su botón.
   */
  const setSelectedWithFocus = (strip: StripName, isSelected: boolean) => {
    flushSync(() => selectStrip(isSelected ? strip : null));
    timelineRef.current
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

  /** Lo que hacen igual las dos barras. */
  const barProps = (
    strip: StripName,
    hold?: GestureTarget["hold"]
  ): Omit<BarProps, "start" | "end"> => ({
    isSelected: selectedStrip === strip,
    onPointerDown: (event) =>
      startDrag(event, {
        onTap: () => selectStrip(strip === selectedStrip ? null : strip),
        hold,
      }),
    onHandlePointerDown: (event, handle) => startDrag(event, { handle }),
    onSelect: () => setSelectedWithFocus(strip, true),
  });

  const minLength = Math.min(MIN_VIDEO_CLIP_SECONDS, duration);

  const audioStrip = () => {
    if (!audio) return null;
    // El audio cuenta desde el principio del trozo, y las barras, del archivo.
    const audioStart = start + audio.startsAt;
    const audioEnd = start + videoAudioEnd(audio);
    const minAudio = Math.min(MIN_VIDEO_AUDIO_SECONDS, audio.length);
    const slide = (moved: number) =>
      moveAudio(video, clip, slideAudio(audio, clip, moved));
    return (
      <AudioStrip
        {...barProps("audio", {
          onHold: () => selectStrip("audio"),
          move: slide,
        })}
        audio={audio}
        timeline={timeline}
        isHeld={gesture === "hold"}
        wave={
          isShorterThanClip(audio, clip)
            ? {
                label: "Momento del audio",
                value: audioStart,
                min: start,
                max: end - audio.length,
                step: SLIDE_STEP_SECONDS,
                onMove: (to) => slide(to - audioStart),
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
          value: audioStart,
          min: Math.max(start, audioStart - audio.start),
          max: audioEnd - minAudio,
          step: TRIM_STEP_SECONDS,
          onMove: (to) =>
            showAudio(video, clip, trimAudioStart(audio, to - start), "start"),
        }}
        end={{
          label: "Final del audio",
          value: audioEnd,
          min: audioStart + minAudio,
          max: Math.min(end, audioStart + audio.duration - audio.start),
          step: TRIM_STEP_SECONDS,
          onMove: (to) =>
            showAudio(
              video,
              clip,
              trimAudioEnd(audio, clip, to - start),
              "end"
            ),
        }}
      />
    );
  };

  return (
    <div
      ref={timelineRef}
      className={styles.timeline}
      style={MEASURES}
      role="group"
      aria-label="Reproducción del video"
      data-dragging={gesture ?? undefined}
      // Lo que no es una barra: tocarlo suelta la seleccionada.
      onPointerDown={(event) =>
        startDrag(event, { onTap: () => selectStrip(null) })
      }
      onKeyDown={deselectOnEscape}
      {...dragHandlers}
    >
      <div className={styles.lanes}>
        <TimelineRuler timeline={timeline} start={start} length={clip.length} />
        <VideoStrip
          {...barProps("video")}
          video={video}
          clip={clip}
          timeline={timeline}
          start={{
            label: "Inicio del video",
            value: start,
            min: 0,
            max: end - minLength,
            step: TRIM_STEP_SECONDS,
            onMove: (to) =>
              showVideoClip(video, trimVideoStart(clip, to), "start"),
          }}
          end={{
            label: "Final del video",
            value: end,
            min: start + minLength,
            max: duration,
            step: TRIM_STEP_SECONDS,
            onMove: (to) =>
              showVideoClip(video, trimVideoEnd(clip, to, duration), "end"),
          }}
        />
        {audioStrip()}
        <Playhead
          timeline={timeline}
          start={start}
          end={end}
          duration={duration}
          // Con el asa en la línea, lo que enseña el video sí es lo de debajo.
          isDimmed={gesture === "trim" && !isAtLine}
          onMove={jumpTo}
        />
      </div>
      <PlayerTimes
        video={element}
        timeline={timeline}
        clip={clip}
        audio={audio}
        selectedStrip={selectedStrip}
        isEditing={gesture === "trim" || gesture === "hold"}
      />
    </div>
  );
};

export default PlayerTimeline;
