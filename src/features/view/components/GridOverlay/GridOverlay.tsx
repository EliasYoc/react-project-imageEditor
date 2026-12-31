import { useUiStore } from "../../../../app/uiStore";
import { documentRectOnScreen } from "../../../../editor/engine/viewport";
import { StageOverlayPortal } from "../../../../editor/stage/StageOverlayPortal";
import { useViewStore } from "../../../../editor/stage/viewStore";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { GRID_SIZES } from "../../constants/gridSizes";
import { useGridTone } from "../../hooks/useGridTone";
import { useGridStore } from "../../stores/gridStore";
import { gridPaths } from "../../utils/gridPaths";
import styles from "./GridOverlay.module.css";

const Grid = () => {
  const size = useGridStore((state) => state.size);
  const view = useViewStore((state) => state.view);
  const canvasSize = useEditorStore((state) => state.canvasSize);
  const tone = useGridTone();
  const { center, lines } = gridPaths(
    documentRectOnScreen(canvasSize, view),
    GRID_SIZES[size].cells,
    window.devicePixelRatio
  );

  return (
    <svg className={styles.grid} data-tone={tone} aria-hidden="true">
      <path className={styles.edge} d={center + lines} />
      <path className={styles.lines} d={lines} />
      <path className={styles.center} d={center} />
    </svg>
  );
};

/**
 * La cuadrícula para colocar los elementos (`ViewMenu` la muestra y la
 * oculta). Va encima del lienzo, no en él: seguir el zoom no lo repinta y no
 * puede salir en la exportación, en la miniatura del inicio ni en los colores
 * que se miran del documento. Deja pasar el puntero.
 */
const GridOverlay = () => {
  const isVisible = useUiStore((state) => state.isGridVisible);
  return (
    isVisible && (
      <StageOverlayPortal>
        <Grid />
      </StageOverlayPortal>
    )
  );
};

export default GridOverlay;
