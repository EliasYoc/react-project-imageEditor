import { Music } from "lucide-react";
import type { PointerEvent } from "react";
import type { AudioClip } from "../../../../editor/model/types";
import { videoAudioEnd } from "../../../../editor/model/videoAudio";
import { AudioWave } from "../../../audio";
import { HANDLE_WIDTH } from "../../constants/timeline";
import { framePosition } from "../../utils/framePosition";
import {
  secondsSliderProps,
  type SecondsSlider,
} from "../../utils/sliderProps";
import TrimFrame, { type TrimHandle } from "../TrimFrame/TrimFrame";
import styles from "./AudioStrip.module.css";

interface AudioStripProps {
  /** El audio tal como se oye con el trozo del video (`audioInVideo`). */
  audio: AudioClip;
  videoDuration: number;
  isSelected: boolean;
  /** Se mantiene pulsada: se arrastra ella, y no la línea. */
  isHeld: boolean;
  /** La onda: qué parte suena o, en un audio corto, en qué momento. */
  wave: SecondsSlider;
  start: TrimHandle;
  end: TrimHandle;
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  /** Con una tecla o el lector de pantalla; los toques van con el puntero. */
  onSelect: () => void;
}

/**
 * La barra del audio de un video, a la escala del video: lo que hay bajo la
 * línea es lo que suena. Seleccionada, enseña la onda entera alrededor del trozo
 * y sus asas; si no, es un botón con su título que la selecciona.
 */
const AudioStrip = ({
  audio,
  videoDuration,
  isSelected,
  isHeld,
  wave,
  start,
  end,
  onPointerDown,
  onSelect,
}: AudioStripProps) => (
  <div
    className={styles.strip}
    style={framePosition(
      audio.startsAt / videoDuration,
      videoAudioEnd(audio) / videoDuration
    )}
    data-strip="audio"
    data-selected={isSelected || undefined}
    data-held={isHeld || undefined}
    onPointerDown={onPointerDown}
  >
    {isSelected ? (
      <>
        <div className={styles.wave} {...secondsSliderProps(wave)}>
          <div className={styles.box} />
          <AudioWave
            audio={audio}
            videoDuration={videoDuration}
            inset={HANDLE_WIDTH}
          />
        </div>
        <TrimFrame start={start} end={end} isHeld={isHeld} />
      </>
    ) : (
      <button
        type="button"
        className={styles.select}
        aria-label={`Recortar el audio: ${audio.title}`}
        onClick={onSelect}
      >
        <span className={styles.box} />
        <AudioWave
          audio={audio}
          videoDuration={videoDuration}
          inset={HANDLE_WIDTH}
          isCompact
        />
        <span className={styles.title}>
          <Music aria-hidden="true" />
          <span className={styles.titleText}>{audio.title}</span>
        </span>
      </button>
    )}
  </div>
);

export default AudioStrip;
