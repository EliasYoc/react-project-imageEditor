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
  isActive: boolean;
  /** Arrastrarla mueve el trozo, no la línea. */
  isTrimmed: boolean;
  start: TrimHandle;
  end: TrimHandle;
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  /** Con una tecla o el lector de pantalla; los toques van con el puntero. */
  onActivate: () => void;
}

/**
 * La barra del video: sus miniaturas de lado a lado y el trozo elegido, con sus
 * asas si es la activa. Si no, es un botón que la activa.
 */
const VideoStrip = ({
  video,
  clip,
  isActive,
  isTrimmed,
  start,
  end,
  onPointerDown,
  onActivate,
}: VideoStripProps) => (
  <div
    className={styles.strip}
    style={framePosition(
      clip.start / video.duration,
      videoClipEnd(clip) / video.duration
    )}
    data-strip="video"
    data-active={isActive || undefined}
    data-trimmed={isTrimmed || undefined}
    onPointerDown={onPointerDown}
  >
    <ThumbnailTrack video={video} />
    <div className={styles.shade} data-side="start" />
    <div className={styles.shade} data-side="end" />
    {isActive ? (
      <TrimFrame start={start} end={end} />
    ) : (
      <button
        type="button"
        className={styles.activate}
        aria-label="Recortar el video"
        onClick={onActivate}
      />
    )}
  </div>
);

export default VideoStrip;
