import type { PointerEvent } from "react";
import type { VideoClip, VideoSource } from "../../../../editor/model/types";
import { videoClipEnd } from "../../../../editor/model/videoClip";
import { framePosition } from "../../utils/framePosition";
import ThumbnailTrack from "../ThumbnailTrack/ThumbnailTrack";
import TrimFrame, { type TrimHandle } from "../TrimFrame/TrimFrame";
import styles from "./VideoStrip.module.css";

interface VideoStripProps {
  video: VideoSource;
  clip: VideoClip;
  isSelected: boolean;
  /** Más baja, para dejar sitio a la del audio seleccionada. */
  isCompact: boolean;
  /** Arrastrarla mueve el trozo, no la línea. */
  isTrimmed: boolean;
  start: TrimHandle;
  end: TrimHandle;
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  /** Con una tecla o el lector de pantalla; los toques van con el puntero. */
  onSelect: () => void;
}

/**
 * La barra del video: sus miniaturas de lado a lado y el trozo elegido, con sus
 * asas si está seleccionada. Si no, es un botón que la selecciona.
 */
const VideoStrip = ({
  video,
  clip,
  isSelected,
  isCompact,
  isTrimmed,
  start,
  end,
  onPointerDown,
  onSelect,
}: VideoStripProps) => (
  <div
    className={styles.strip}
    style={framePosition(
      clip.start / video.duration,
      videoClipEnd(clip) / video.duration
    )}
    data-strip="video"
    data-selected={isSelected || undefined}
    data-compact={isCompact || undefined}
    data-trimmed={isTrimmed || undefined}
    onPointerDown={onPointerDown}
  >
    <ThumbnailTrack video={video} />
    <div className={styles.shade} data-side="start" />
    <div className={styles.shade} data-side="end" />
    {isSelected ? (
      <TrimFrame start={start} end={end} />
    ) : (
      <button
        type="button"
        className={styles.select}
        aria-label="Recortar el video"
        onClick={onSelect}
      />
    )}
  </div>
);

export default VideoStrip;
