import { Pause, Play } from "lucide-react";
import { IconButton } from "../../../components/ui/Button";
import { ToolbarButton } from "../../../components/ui/Toolbar";
import {
  isNotificationElement,
  isTextElement,
  textAnimationOf,
} from "../../../editor/model/types";
import {
  playDocumentPreview,
  stopCanvasPreview,
  useIsDocumentPreviewPlaying,
} from "../../../editor/stage/playbackClock";
import { useEditorStore } from "../../../editor/store/editorStore";
import {
  selectSelectedElement,
  selectVideo,
} from "../../../editor/store/selectors";
import styles from "./PreviewPlayButton.module.css";

/**
 * ▶ en la barra de una notificación o de un texto con animación, en una foto o
 * un lienzo sin audio: los muestra todos como saldrán en el video. Con audio o
 * en un video no sale: allí se ven con su propio ▶.
 */
const PreviewPlayButton = () => {
  const isAvailable = useEditorStore((state) => {
    if (selectVideo(state) || state.audio) return false;
    const selected = selectSelectedElement(state);
    return (
      isNotificationElement(selected) ||
      (isTextElement(selected) && textAnimationOf(selected) !== null)
    );
  });
  const isPlaying = useIsDocumentPreviewPlaying();
  if (!isAvailable) return null;
  return (
    <ToolbarButton>
      <IconButton
        size="sm"
        icon={isPlaying ? Pause : Play}
        aria-label={isPlaying ? "Pausar" : "Reproducir"}
        className={styles.button}
        onClick={isPlaying ? stopCanvasPreview : playDocumentPreview}
      />
    </ToolbarButton>
  );
};

export default PreviewPlayButton;
