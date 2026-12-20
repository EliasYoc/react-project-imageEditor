import { PaintBucket } from "lucide-react";
import { useState } from "react";
import { IconButton } from "../../../../components/ui/Button";
import { ColorControl } from "../../../../components/ui/ColorControl";
import { Panel } from "../../../../components/ui/Panel";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import {
  brushEffect,
  canFillCanvas,
  getBrushPreset,
} from "../../../../editor/engine/brushes/presets";
import { COLOR_PRESETS } from "../../../../editor/engine/fill/presets";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  selectBrushColor,
  selectBrushPresetId,
} from "../../../../editor/store/selectors";
import { SHORTCUT_LABELS } from "../../../shortcuts";
import BrushLibrary from "../BrushLibrary/BrushLibrary";
import { BRUSH_ICONS } from "../../constants/brushIcons";
import styles from "./DrawingTools.module.css";

/** Lo que hace «Rellenar» en todo el lienzo, según la herramienta activa. */
const FILL_LABELS = {
  paint: "Rellenar el lienzo",
  blur: "Desenfocar el lienzo",
  erase: "Borrar todo el lienzo",
} as const;

/** Por qué «Rellenar» está desactivado (con el mezclador). */
const fillUnavailableLabel = (brushName: string) =>
  `Rellenar no funciona con ${brushName}`;

/**
 * Herramientas de dibujo: pincel, borrador, rellenar y color.
 *
 * Como en Procreate: pulsar la herramienta que NO está activa cambia a ella
 * (al último pincel o borrador usado); pulsar la que ya está activa abre la
 * biblioteca de pinceles para elegir otro.
 */
const DrawingTools = () => {
  const presetId = useEditorStore(selectBrushPresetId);
  const lastDrawId = useEditorStore((state) => state.brush.lastDrawPresetId);
  const lastEraserId = useEditorStore(
    (state) => state.brush.lastEraserPresetId
  );
  const color = useEditorStore(selectBrushColor);
  const setBrushColor = useEditorStore((state) => state.setBrushColor);
  const selectDrawBrush = useEditorStore((state) => state.selectDrawBrush);
  const selectEraser = useEditorStore((state) => state.selectEraser);
  const fillCanvas = useEditorStore((state) => state.fillCanvas);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);

  const isErasing = getBrushPreset(presetId).kind === "eraser";
  const drawBrush = getBrushPreset(lastDrawId);
  const eraser = getBrushPreset(lastEraserId);
  const canFill = canFillCanvas(presetId);
  const fillLabel = !canFill
    ? fillUnavailableLabel(getBrushPreset(presetId).name)
    : isErasing
      ? FILL_LABELS.erase
      : brushEffect(presetId) === "blur"
        ? FILL_LABELS.blur
        : FILL_LABELS.paint;

  return (
    <>
      <ToolbarButton>
        <IconButton
          icon={BRUSH_ICONS[lastDrawId]}
          aria-label={`Pincel: ${drawBrush.name}`}
          title={isErasing ? `Pincel: ${drawBrush.name}` : "Elegir otro pincel"}
          shortcut={SHORTCUT_LABELS.drawBrush}
          aria-pressed={!isErasing}
          className={styles.tool}
          onClick={() =>
            isErasing ? selectDrawBrush() : setIsLibraryOpen(true)
          }
        />
      </ToolbarButton>
      <ToolbarButton>
        <IconButton
          icon={BRUSH_ICONS[lastEraserId]}
          aria-label={`Borrador: ${eraser.name}`}
          title={
            isErasing ? "Elegir otro borrador" : `Borrador: ${eraser.name}`
          }
          shortcut={SHORTCUT_LABELS.eraser}
          aria-pressed={isErasing}
          className={styles.tool}
          onClick={() => (isErasing ? setIsLibraryOpen(true) : selectEraser())}
        />
      </ToolbarButton>
      <ToolbarButton>
        <IconButton
          icon={PaintBucket}
          aria-label={fillLabel}
          // `aria-disabled` y no `disabled`: un botón `disabled` no recibe
          // el ratón, y su tooltip, que explica por qué, no saldría. Al
          // pulsarlo no hace nada (`fillCanvas` no rellena con este pincel).
          aria-disabled={!canFill || undefined}
          onClick={fillCanvas}
        />
      </ToolbarButton>
      {/* Sin transparencia: la del trazo es la opacidad de cada pincel. */}
      <ColorControl
        label="Color del pincel"
        isToolbarItem
        color={color}
        onChange={setBrushColor}
        swatches={COLOR_PRESETS}
      />
      <Panel
        open={isLibraryOpen}
        onOpenChange={setIsLibraryOpen}
        title="Pinceles"
        // El de la herramienta activa, que es la que abre la biblioteca.
        icon={BRUSH_ICONS[presetId]}
      >
        <BrushLibrary />
      </Panel>
    </>
  );
};

export default DrawingTools;
