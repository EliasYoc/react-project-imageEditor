import { Pause, Play } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { isNotificationElement } from "../../../../editor/model/types";
import {
  playNotificationPreview,
  stopNotificationPreview,
  useIsNotificationPreviewPlaying,
} from "../../../../editor/stage/notificationClock";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { selectSelectedElement } from "../../../../editor/store/selectors";
import { useNotificationPlace } from "../../hooks/useNotificationPlace";
import styles from "./NotificationPlayButton.module.css";

/**
 * ▶ en la barra de la notificación seleccionada, en una foto o un lienzo sin
 * audio: muestra todas como saldrán en el video, una detrás de otra. Con
 * audio o en un video no sale: allí se ven con su propio ▶.
 */
const NotificationPlayButton = () => {
  const isNotificationSelected = useEditorStore((state) =>
    isNotificationElement(selectSelectedElement(state))
  );
  const isPlaying = useIsNotificationPreviewPlaying();
  const place = useNotificationPlace();
  if (!isNotificationSelected || place !== "canvas") return null;
  return (
    <ToolbarButton>
      <IconButton
        size="sm"
        icon={isPlaying ? Pause : Play}
        aria-label={isPlaying ? "Pausar" : "Reproducir"}
        className={styles.button}
        onClick={isPlaying ? stopNotificationPreview : playNotificationPreview}
      />
    </ToolbarButton>
  );
};

export default NotificationPlayButton;
