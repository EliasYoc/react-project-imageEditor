import { Trash2 } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { HistoryButtons } from "../../../../components/ui/HistoryButtons";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  selectAudio,
  selectCanRedoVideo,
  selectCanUndoVideo,
} from "../../../../editor/store/selectors";
import { MusicCardButton } from "../../../audio";
import { SHORTCUT_LABELS } from "../../../shortcuts";
import { useSelectedStrip } from "../../stores/selectedStripStore";
import VolumeControl from "../VolumeControl/VolumeControl";
import styles from "./PlayerControls.module.css";

/**
 * Lo que va encima de las barras, a la izquierda: el volumen, los
 * botones de deshacer y rehacer de su propio historial (el recorte, el volumen
 * y el audio) y, con la barra del audio seleccionada, la tarjeta de la canción
 * y quitarlo. En la sección Reproductor los de la cabecera, que son los del
 * dibujo, no salen.
 */
const PlayerControls = () => {
  const canUndo = useEditorStore(selectCanUndoVideo);
  const canRedo = useEditorStore(selectCanRedoVideo);
  const undoVideo = useEditorStore((state) => state.undoVideo);
  const redoVideo = useEditorStore((state) => state.redoVideo);
  const setAudio = useEditorStore((state) => state.setAudio);
  const hasAudio = useEditorStore(selectAudio) !== null;
  const isAudioSelected = useSelectedStrip() === "audio";

  return (
    <div className={styles.controls} data-has-audio={hasAudio || undefined}>
      <VolumeControl />
      <HistoryButtons
        className={styles.group}
        label="Deshacer y rehacer los cambios del video"
        size="sm"
        tooltipSide="top"
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undoVideo}
        onRedo={redoVideo}
        shortcuts={SHORTCUT_LABELS}
      />
      {isAudioSelected && (
        <div className={styles.group}>
          <MusicCardButton />
          <IconButton
            icon={Trash2}
            size="sm"
            aria-label="Quitar audio"
            tooltipSide="top"
            onClick={() => setAudio(null)}
          />
        </div>
      )}
    </div>
  );
};

export default PlayerControls;
