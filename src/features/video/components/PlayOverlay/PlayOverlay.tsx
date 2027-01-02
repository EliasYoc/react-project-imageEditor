import { Play } from "lucide-react";
import type { VideoSource } from "../../../../editor/model/types";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { SHORTCUT_LABELS } from "../../../shortcuts";
import { useIsVideoPlaying } from "../../hooks/useIsVideoPlaying";
import { togglePlayback } from "../../utils/playback";
import styles from "./PlayOverlay.module.css";

/**
 * El ▶ en el centro del lienzo, en la sección Reproductor: dice que el video
 * está en pausa y que tocar lo reproduce. En marcha se desvanece, y también
 * mientras se elige la tarjeta de la canción, que sale en el centro.
 *
 * El dedo y el ratón lo atraviesan (`pointer-events: none`): los recibe el
 * lienzo, donde un toque en cualquier sitio reproduce o pausa y dos dedos
 * hacen zoom, también si empiezan encima del ▶. Es un botón para el teclado y
 * los lectores de pantalla.
 */
const PlayOverlay = ({ video: { element } }: { video: VideoSource }) => {
  const isPlaying = useIsVideoPlaying(element);
  const isChoosingCard = useEditorStore((state) => state.isEditingAudio);
  return (
    <button
      type="button"
      className={styles.button}
      data-hidden={isPlaying || isChoosingCard || undefined}
      aria-label={isPlaying ? "Pausar el video" : "Reproducir el video"}
      aria-keyshortcuts={SHORTCUT_LABELS.togglePlayback}
      onClick={() => togglePlayback(element)}
    >
      <Play aria-hidden="true" />
    </button>
  );
};

export default PlayOverlay;
