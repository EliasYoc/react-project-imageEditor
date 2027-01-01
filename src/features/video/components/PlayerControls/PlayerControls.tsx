import { HistoryButtons } from "../../../../components/ui/HistoryButtons";
import type { VideoSource } from "../../../../editor/model/types";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  selectCanRedoVideo,
  selectCanUndoVideo,
} from "../../../../editor/store/selectors";
import { SHORTCUT_LABELS } from "../../../shortcuts";
import VolumeControl from "../VolumeControl/VolumeControl";
import styles from "./PlayerControls.module.css";

/**
 * Lo que va encima de la tira del video, a la izquierda: su volumen y los
 * botones de deshacer y rehacer de su propio historial (el recorte y el
 * volumen). En la sección Reproductor los de la cabecera, que son los del
 * dibujo, no salen.
 */
const PlayerControls = ({ video }: { video: VideoSource }) => {
  const canUndo = useEditorStore(selectCanUndoVideo);
  const canRedo = useEditorStore(selectCanRedoVideo);
  const undoVideo = useEditorStore((state) => state.undoVideo);
  const redoVideo = useEditorStore((state) => state.redoVideo);

  return (
    <div className={styles.controls}>
      <VolumeControl video={video} />
      <HistoryButtons
        className={styles.history}
        label="Deshacer y rehacer los cambios del video"
        size="sm"
        tooltipSide="top"
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undoVideo}
        onRedo={redoVideo}
        shortcuts={SHORTCUT_LABELS}
      />
    </div>
  );
};

export default PlayerControls;
