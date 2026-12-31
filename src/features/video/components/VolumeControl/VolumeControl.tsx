import { Volume2, VolumeX } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import type { VideoSource } from "../../../../editor/model/types";
import { useVideoPlayback } from "../../hooks/useVideoPlayback";
import { toggleMuted } from "../../utils/playback";
import styles from "./VolumeControl.module.css";

/** El botón redondo del sonido, encima de la tira del video. */
const VolumeControl = ({ video: { element } }: { video: VideoSource }) => {
  const { isMuted } = useVideoPlayback(element);
  return (
    <div className={styles.control}>
      <IconButton
        icon={isMuted ? VolumeX : Volume2}
        aria-label={isMuted ? "Activar el sonido" : "Silenciar"}
        tooltipSide="top"
        onClick={() => toggleMuted(element)}
      />
    </div>
  );
};

export default VolumeControl;
