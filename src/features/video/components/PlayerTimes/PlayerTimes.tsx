import { useStore } from "zustand";
import type { AudioClip, VideoClip } from "../../../../editor/model/types";
import { isShorterThanClip } from "../../../../editor/model/videoAudio";
import { videoClipEnd } from "../../../../editor/model/videoClip";
import { formatSeconds, formatTime } from "../../../../lib/formatTime";
import { useIsVideoPlaying } from "../../hooks/useIsVideoPlaying";
import type { StripName } from "../../stores/selectedStripStore";
import type { TimelineView } from "../../utils/timelineView";
import styles from "./PlayerTimes.module.css";

/** Con menos canción sin sonar que esta, en segundos, no hay otra parte que elegir. */
const MIN_SPARE_SECONDS = 0.1;

/** Con ninguna barra seleccionada no hay asas a la vista. */
const SELECT_HINT = "Toca una barra para recortarla";

/** Lo que se puede hacer con el audio y no se ve a simple vista. */
const audioHint = (audio: AudioClip, clip: VideoClip) => {
  if (isShorterThanClip(audio, clip)) return "Mantén pulsado para moverlo";
  return audio.duration - audio.length > MIN_SPARE_SECONDS
    ? "Mantén pulsado para elegir otra parte"
    : null;
};

interface PlayerTimesProps {
  video: HTMLVideoElement;
  timeline: TimelineView;
  clip: VideoClip;
  /** El audio tal como se oye, si lo hay. */
  audio: AudioClip | null;
  selectedStrip: StripName | null;
  /** Se está cambiando el trozo del video o el audio. */
  isEditing: boolean;
}

/**
 * Los tiempos, debajo de las barras: por dónde va y cuánto dura, con un aviso de
 * lo que se puede hacer, o, mientras se recorta, lo que está cambiando. El
 * lector de pantalla ya lo lee todo en las barras y sus sliders.
 */
const PlayerTimes = ({
  video,
  timeline,
  clip,
  audio,
  selectedStrip,
  isEditing,
}: PlayerTimesProps) => {
  const isPlaying = useIsVideoPlaying(video);
  const selectedAudio = selectedStrip === "audio" ? audio : null;
  const time = useStore(timeline, ({ now }) => formatTime(now - clip.start));
  if (isEditing) {
    const from = selectedAudio ? selectedAudio.start : clip.start;
    const to = selectedAudio
      ? selectedAudio.start + selectedAudio.length
      : videoClipEnd(clip);
    return (
      <p className={styles.times} aria-hidden="true">
        {selectedAudio && "Audio: "}
        {formatTime(from)} – {formatTime(to)}{" "}
        <span className={styles.secondary}>· {formatSeconds(to - from)}</span>
      </p>
    );
  }
  const hint = selectedAudio
    ? audioHint(selectedAudio, clip)
    : !selectedStrip && !isPlaying && SELECT_HINT;
  return (
    <p className={styles.times} aria-hidden="true">
      {time}{" "}
      <span className={styles.secondary}>
        / {formatTime(clip.length)}
        {hint && ` · ${hint}`}
      </span>
    </p>
  );
};

export default PlayerTimes;
