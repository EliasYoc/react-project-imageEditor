import { Trash2 } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { AngleDial } from "../../../../components/ui/AngleDial";
import { ColorField } from "../../../../components/ui/ColorField";
import {
  GradientStopsBar,
  useSelectedStop,
} from "../../../../components/ui/GradientStopsBar";
import { GradientPresets } from "../../../../components/ui/GradientPresets";
import { Segmented } from "../../../../components/ui/Segmented";
import {
  MIN_STOPS,
  removeStop,
  setStopColor,
} from "../../../../editor/engine/fill/stops";
import { textGradientCss } from "../../../../editor/elements/textGradient";
import type { Gradient, GradientType } from "../../../../editor/model/types";
import styles from "./TextGradientEditor.module.css";
import { TEXT_GRADIENT_PRESETS } from "../../constants/textGradientPresets";

const TYPES: { value: GradientType; label: string }[] = [
  { value: "linear", label: "Lineal" },
  { value: "radial", label: "Radial" },
];

interface TextGradientEditorProps {
  gradient: Gradient;
  /** `mergeKey`: arrastrar una parada o el dial es un solo paso del historial. */
  onChange: (gradient: Gradient, mergeKey?: string) => void;
  isColorOpen: boolean;
  onToggleColor: () => void;
}

/**
 * Degradado del texto: forma (lineal o radial), ángulo, paradas y presets.
 * Reutiliza la barra de paradas y el dial del editor de fondo. Sale en la
 * sección «Degradado» de "Fuente y estilo" y, con el degradado activado, en
 * el botón de color de la barra (`TextColorControl`).
 */
const TextGradientEditor = ({
  gradient,
  onChange,
  isColorOpen,
  onToggleColor,
}: TextGradientEditorProps) => {
  const { selectedStop, selectStop } = useSelectedStop(gradient);

  return (
    <>
      <Segmented
        label="Forma del degradado"
        size="sm"
        value={gradient.type}
        onChange={(type) => onChange({ ...gradient, type })}
        items={TYPES}
      />

      <div className={styles.gradientRow}>
        {/* Muestra con letras: así se verá el texto. */}
        <span
          className={styles.gradientSample}
          style={{ backgroundImage: textGradientCss(gradient) }}
          aria-hidden="true"
        >
          Aa
        </span>
        {gradient.type === "linear" && (
          <AngleDial
            value={gradient.angle}
            onChange={(angle) =>
              onChange({ ...gradient, angle }, "gradientAngle")
            }
          />
        )}
      </div>

      {/* La papelera, a la derecha de la barra: quita la parada elegida. */}
      <div className={styles.stopsRow}>
        <GradientStopsBar
          gradient={gradient}
          selectedId={selectedStop?.id ?? null}
          onSelect={selectStop}
          onChange={onChange}
        />
        <IconButton
          icon={Trash2}
          size="sm"
          aria-label="Quitar parada"
          disabled={!selectedStop || gradient.stops.length <= MIN_STOPS}
          onClick={() =>
            selectedStop && onChange(removeStop(gradient, selectedStop.id))
          }
        />
      </div>

      {selectedStop && (
        <ColorField
          label="Color de la parada"
          color={selectedStop.color}
          isOpen={isColorOpen}
          onToggle={onToggleColor}
          onChange={(color) =>
            onChange(
              setStopColor(gradient, selectedStop.id, color),
              `gradientStopColor:${selectedStop.id}`
            )
          }
        />
      )}

      <GradientPresets
        presets={TEXT_GRADIENT_PRESETS}
        toCss={(preset) => textGradientCss(preset.gradient)}
        minSize={40}
        onSelect={({ gradient }) => {
          onChange(gradient);
          selectStop(gradient.stops[0].id);
        }}
      />
    </>
  );
};

export default TextGradientEditor;
