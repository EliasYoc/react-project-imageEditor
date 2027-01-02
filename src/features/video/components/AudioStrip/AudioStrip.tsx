import { Music } from "lucide-react";
import type { AudioClip } from "../../../../editor/model/types";
import { AudioWave } from "../../../audio";
import { AUDIO_STRIP_HEIGHT, BAR_RADIUS } from "../../constants/timeline";
import {
  secondsSliderProps,
  type SecondsSlider,
} from "../../utils/sliderProps";
import type { TimelineView } from "../../utils/timelineView";
import TimelineBar, { type BarProps } from "../TimelineBar/TimelineBar";
import styles from "./AudioStrip.module.css";

interface AudioStripProps extends BarProps {
  /** El audio tal como se oye con el trozo del video (`audioInVideo`). */
  audio: AudioClip;
  timeline: TimelineView;
  /** La onda: qué parte suena o, en un audio corto, en qué momento. */
  wave: SecondsSlider;
}

/**
 * La barra del audio de un video: lo que hay bajo la línea es lo que suena.
 * Seleccionada, el resto de la canción sigue en gris a los lados.
 */
const AudioStrip = ({ audio, timeline, wave, ...bar }: AudioStripProps) => (
  <div className={styles.strip}>
    <AudioWave
      audio={audio}
      startsAt={bar.start.value}
      timeline={timeline}
      height={AUDIO_STRIP_HEIGHT}
      radius={BAR_RADIUS}
      isSelected={bar.isSelected}
    />
    <TimelineBar
      name="audio"
      label={`Recortar el audio: ${audio.title}`}
      timeline={timeline}
      title={
        <span className={styles.title}>
          <Music aria-hidden="true" />
          <span className={styles.titleText}>{audio.title}</span>
        </span>
      }
      {...bar}
    >
      <div className={styles.wave} {...secondsSliderProps(wave)} />
    </TimelineBar>
  </div>
);

export default AudioStrip;
