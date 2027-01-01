import type { AudioClip, VideoClip } from "../../../../editor/model/types";
import { isShorterThanClip } from "../../../../editor/model/videoAudio";
import { videoClipEnd } from "../../../../editor/model/videoClip";
import { formatSeconds, formatTime } from "../../../../lib/formatTime";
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
  clip: VideoClip;
  /** El segundo del video que se ve. */
  seconds: number;
  /** El audio tal como se oye, si su barra está seleccionada. */
  audio: AudioClip | null;
  /** Lo que se está arrastrando: la línea, o algo que cambia el trozo o el audio. */
  dragged: "playhead" | "edit" | null;
}

/**
 * Los tiempos, debajo de las barras: el trozo del video o, con la barra del
 * audio seleccionada, por dónde va y cómo se mueve la canción. Mientras se
 * arrastra, lo que está cambiando. El lector de pantalla ya los lee en los
 * sliders.
 */
const PlayerTimes = ({ clip, seconds, audio, dragged }: PlayerTimesProps) => {
  if (audio && dragged !== "edit") {
    const hint = audioHint(audio, clip);
    return (
      <p className={styles.times} aria-hidden="true">
        {formatTime(seconds - clip.start)}{" "}
        <span className={styles.secondary}>
          / {formatTime(clip.length)}
          {hint && ` · ${hint}`}
        </span>
      </p>
    );
  }
  if (dragged === "playhead") {
    return (
      <p className={styles.times} aria-hidden="true">
        {formatTime(seconds)}
      </p>
    );
  }
  const from = audio ? audio.start : clip.start;
  const to = audio ? audio.start + audio.length : videoClipEnd(clip);
  return (
    <p className={styles.times} aria-hidden="true">
      {audio && "Audio: "}
      {formatTime(from)} – {formatTime(to)}{" "}
      <span className={styles.secondary}>· {formatSeconds(to - from)}</span>
    </p>
  );
};

export default PlayerTimes;
