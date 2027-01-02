import { useStore } from "zustand";
import type { AudioClip, VideoClip } from "../../../../editor/model/types";
import { isShorterThanClip } from "../../../../editor/model/videoAudio";
import { videoClipEnd } from "../../../../editor/model/videoClip";
import { formatSeconds, formatTime } from "../../../../lib/formatTime";
import type { TimelineView } from "../../utils/timelineView";
import styles from "./PlayerTimes.module.css";

/** Con menos canción sin sonar que esta, en segundos, no hay otra parte que elegir. */
const MIN_SPARE_SECONDS = 0.1;

/** Lo que se puede hacer con el audio y no se ve a simple vista. */
const audioHint = (audio: AudioClip, clip: VideoClip) => {
  if (isShorterThanClip(audio, clip)) return "Mantén pulsado para moverlo";
  return audio.duration - audio.length > MIN_SPARE_SECONDS
    ? "Mantén pulsado para elegir otra parte"
    : null;
};

interface PlayerTimesProps {
  timeline: TimelineView;
  clip: VideoClip;
  /** El audio tal como se oye, si su barra está seleccionada. */
  audio: AudioClip | null;
  /** Se está cambiando el trozo del video o el audio. */
  isEditing: boolean;
}

/**
 * Los tiempos, debajo de las barras: por dónde va y cuánto dura o, mientras se
 * recorta, lo que está cambiando. El lector de pantalla ya los lee en los
 * sliders.
 */
const PlayerTimes = ({
  timeline,
  clip,
  audio,
  isEditing,
}: PlayerTimesProps) => {
  const time = useStore(timeline, ({ now }) => formatTime(now - clip.start));
  if (isEditing) {
    const from = audio ? audio.start : clip.start;
    const to = audio ? audio.start + audio.length : videoClipEnd(clip);
    return (
      <p className={styles.times} aria-hidden="true">
        {audio && "Audio: "}
        {formatTime(from)} – {formatTime(to)}{" "}
        <span className={styles.secondary}>· {formatSeconds(to - from)}</span>
      </p>
    );
  }
  const hint = audio && audioHint(audio, clip);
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
