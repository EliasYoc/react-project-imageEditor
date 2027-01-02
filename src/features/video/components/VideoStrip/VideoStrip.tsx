import type { VideoClip, VideoSource } from "../../../../editor/model/types";
import type { TimelineView } from "../../utils/timelineView";
import ThumbnailTrack from "../ThumbnailTrack/ThumbnailTrack";
import TimelineBar, { type BarProps } from "../TimelineBar/TimelineBar";
import styles from "./VideoStrip.module.css";

interface VideoStripProps extends BarProps {
  video: VideoSource;
  clip: VideoClip;
  timeline: TimelineView;
}

/**
 * La barra del video: las miniaturas de su trozo. Seleccionada, lo recortado
 * sigue en gris a los lados, como en la del audio.
 */
const VideoStrip = ({ video, clip, timeline, ...bar }: VideoStripProps) => (
  <div className={styles.strip}>
    <ThumbnailTrack
      video={video}
      clip={clip}
      timeline={timeline}
      isSelected={bar.isSelected}
    />
    <TimelineBar
      name="video"
      label="Recortar el video"
      timeline={timeline}
      {...bar}
    />
  </div>
);

export default VideoStrip;
