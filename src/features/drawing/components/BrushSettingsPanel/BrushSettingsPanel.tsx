import { ResetButton } from "../../../../components/ui/ResetButton";
import { Slider } from "../../../../components/ui/Slider";
import { Section } from "../../../../components/ui/Section";
import {
  brushEffect,
  getBrushPreset,
} from "../../../../editor/engine/brushes/presets";
import { BRUSH_SIZE_RANGE } from "../../../../editor/model/factories";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  selectBrushPresetId,
  selectCurrentBrush,
} from "../../../../editor/store/selectors";
import { isDeepEqual } from "../../../../lib/isDeepEqual";
import styles from "./BrushSettingsPanel.module.css";
import {
  SLIDER_STEPS,
  sizeToSlider,
  sliderToSize,
  stepSize,
} from "../../utils/sizeScale";

const percent = (value: number) => `${Math.round(value * 100)} %`;

/**
 * Ajustes del pincel actual. Cada preset recuerda los suyos: cambiar la
 * opacidad del Marcador no cambia la del Lápiz.
 */
const BrushSettingsPanel = () => {
  const presetId = useEditorStore(selectBrushPresetId);
  const preset = getBrushPreset(presetId);
  const settings = useEditorStore(selectCurrentBrush);
  const { size, opacity, stabilizer } = settings;
  const setBrushSize = useEditorStore((state) => state.setBrushSize);
  const setBrushOpacity = useEditorStore((state) => state.setBrushOpacity);
  const setBrushStabilizer = useEditorStore(
    (state) => state.setBrushStabilizer
  );
  const resetBrushSettings = useEditorStore(
    (state) => state.resetBrushSettings
  );

  return (
    <Section
      title={`Ajustes de ${preset.name}`}
      variant="subtle"
      className={styles.settings}
      titleAction={
        <ResetButton
          confirmTitle={`¿Restablecer los ajustes de ${preset.name}?`}
          confirmDescription="Volverán a como empiezan y perderás los que hiciste. Lo que ya está dibujado no cambia."
          onReset={resetBrushSettings}
          disabled={isDeepEqual(settings, preset.defaults)}
        />
      }
    >
      {/* Escala cuadrática, como el slider lateral: precisión en tamaños pequeños. */}
      <Slider
        label="Tamaño"
        min={0}
        max={SLIDER_STEPS}
        value={sizeToSlider(size, BRUSH_SIZE_RANGE)}
        valueText={`${size} px`}
        onChange={(position) =>
          setBrushSize(sliderToSize(position, BRUSH_SIZE_RANGE))
        }
        onStep={(steps) =>
          setBrushSize(stepSize(size, steps, BRUSH_SIZE_RANGE))
        }
      />
      <Slider
        // El Desenfoque y el mezclador no pintan: cambian lo que hay debajo.
        label={brushEffect(presetId) ? "Intensidad" : "Opacidad"}
        min={1}
        max={100}
        value={Math.round(opacity * 100)}
        valueText={percent(opacity)}
        onChange={(value) => setBrushOpacity(value / 100)}
      />
      <Slider
        label="Estabilización"
        min={0}
        max={100}
        value={Math.round(stabilizer * 100)}
        valueText={percent(stabilizer)}
        onChange={(value) => setBrushStabilizer(value / 100)}
      />
    </Section>
  );
};

export default BrushSettingsPanel;
