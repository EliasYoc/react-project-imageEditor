import {
  Ellipsis,
  Expand,
  Eye,
  EyeOff,
  Grid3x3,
  Scan,
  Shrink,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useUiStore } from "../../../../app/uiStore";
import { IconButton } from "../../../../components/ui/Button";
import {
  Menu,
  MenuSegments,
  type MenuItem,
} from "../../../../components/ui/Menu";
import { zoomLimits } from "../../../../editor/engine/viewport";
import { ZOOM_STEP, useViewStore } from "../../../../editor/stage/viewStore";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { HOVER_QUERY, useMediaQuery } from "../../../../hooks/useMediaQuery";
import { SHORTCUT_LABELS } from "../../../shortcuts";
import { GRID_SIZE_ITEMS } from "../../constants/gridSizes";
import { useFullscreen } from "../../hooks/useFullscreen";
import { useGridStore } from "../../stores/gridStore";
import styles from "./ViewMenu.module.css";

/**
 * Controles de la vista, en la esquina de abajo a la derecha:
 * - un botón para ocultar o mostrar las barras (cabecera y barra inferior);
 *   sigue a la vista con las barras ocultas, para volver a mostrarlas;
 * - el menú "…" con el nivel de zoom, acercar, alejar, ajustar a la
 *   pantalla, la cuadrícula y la pantalla completa del navegador (donde
 *   exista).
 *
 * Acercar y alejar dejan el menú abierto: se pueden pulsar varias veces
 * viendo cómo cambia el porcentaje. El 100 % es el tamaño real: 1 píxel de
 * la imagen = 1 píxel de pantalla.
 *
 * «Cuadrícula» tampoco lo cierra: al activarla, debajo salen los tamaños de
 * sus cuadros, para probarlos viendo el lienzo (ver `GridOverlay`).
 */
const ViewMenu = () => {
  const scale = useViewStore((state) => state.view.scale);
  const stageSize = useViewStore((state) => state.stageSize);
  const insets = useViewStore((state) => state.insets);
  const zoomBy = useViewStore((state) => state.zoomBy);
  const fitToScreen = useViewStore((state) => state.fitToScreen);
  const canvasSize = useEditorStore((state) => state.canvasSize);
  const areBarsHidden = useUiStore((state) => state.areBarsHidden);
  const toggleBars = useUiStore((state) => state.toggleBars);
  const isGridVisible = useUiStore((state) => state.isGridVisible);
  const toggleGrid = useUiStore((state) => state.toggleGrid);
  const gridSize = useGridStore((state) => state.size);
  const setGridSize = useGridStore((state) => state.setSize);
  // Los atajos solo tienen sentido con teclado y ratón (no en el móvil).
  const hasKeyboard = useMediaQuery(HOVER_QUERY);
  const shortcut = (label: string) => (hasKeyboard ? label : undefined);
  const { canFullscreen, isFullscreen, toggleFullscreen } = useFullscreen();

  const limits = zoomLimits(stageSize, canvasSize, insets);
  // Margen pequeño: la escala límite puede no coincidir exactamente.
  const canZoomOut = scale > limits.min * 1.001;
  const canZoomIn = scale < limits.max * 0.999;

  const items: MenuItem[] = [
    {
      label: "Acercar",
      icon: ZoomIn,
      shouldKeepOpen: true,
      shortcut: shortcut(SHORTCUT_LABELS.zoomIn),
      disabled: !canZoomIn,
      onSelect: () => zoomBy(ZOOM_STEP),
    },
    {
      label: "Alejar",
      icon: ZoomOut,
      shouldKeepOpen: true,
      shortcut: shortcut(SHORTCUT_LABELS.zoomOut),
      disabled: !canZoomOut,
      onSelect: () => zoomBy(1 / ZOOM_STEP),
    },
    {
      label: "Ajustar a la pantalla",
      icon: Scan,
      shortcut: shortcut(SHORTCUT_LABELS.fit),
      onSelect: fitToScreen,
    },
    {
      label: "Cuadrícula",
      icon: Grid3x3,
      shouldKeepOpen: true,
      shortcut: shortcut(SHORTCUT_LABELS.toggleGrid),
      isChecked: isGridVisible,
      onSelect: toggleGrid,
      details: isGridVisible && (
        <MenuSegments
          label="Tamaño de los cuadros"
          value={gridSize}
          onChange={setGridSize}
          items={GRID_SIZE_ITEMS}
        />
      ),
    },
    ...(canFullscreen
      ? [
          {
            label: isFullscreen
              ? "Salir de la pantalla completa"
              : "Pantalla completa",
            icon: isFullscreen ? Shrink : Expand,
            onSelect: toggleFullscreen,
          },
        ]
      : []),
  ];

  return (
    <div className={styles.controls}>
      <IconButton
        size="sm"
        icon={areBarsHidden ? Eye : EyeOff}
        aria-label={areBarsHidden ? "Mostrar las barras" : "Ocultar las barras"}
        shortcut={SHORTCUT_LABELS.toggleBars}
        tooltipSide="top"
        onClick={toggleBars}
      />
      <Menu
        trigger={
          <IconButton
            size="sm"
            icon={Ellipsis}
            aria-label="Más opciones de la vista"
          />
        }
        label={`Zoom: ${Math.round(scale * 100)} %`}
        items={items}
        side="top"
      />
    </div>
  );
};

export default ViewMenu;
