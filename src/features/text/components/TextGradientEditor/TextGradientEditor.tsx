import { AngleDial } from "../../../../components/ui/AngleDial";
import { ColorPopover } from "../../../../components/ui/ColorPopover";
import {
  GRADIENT_STOPS_HINT,
  GradientStopsBar,
  stopColorLabel,
  useOpenStop,
  useSelectedStop,
} from "../../../../components/ui/GradientStopsBar";
import { GradientPresets } from "../../../../components/ui/GradientPresets";
import { Segmented } from "../../../../components/ui/Segmented";
import { setStopColor } from "../../../../editor/engine/fill/stops";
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
}

/**
 * Degradado del texto: forma (lineal o radial), ángulo, paradas y presets.
 * Reutiliza la barra de paradas y el dial del editor de fondo; como allí,
 * tocar una parada abre su color en un globo junto a ella. Sale en la
 * sección «Degradado» de "Fuente y estilo" y, con el degradado activado, en
 * el botón de color de la barra (`TextGradientControl`).
 */
const TextGradientEditor = ({
  gradient,
  onChange,
}: TextGradientEditorProps) => {
  const { selectedStop, selectStop } = useSelectedStop(gradient);
  const { openStop, anchorFor, closeStop } = useOpenStop(selectStop);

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

      <p className={styles.stopsHint}>{GRADIENT_STOPS_HINT}</p>
      <GradientStopsBar
        gradient={gradient}
        selectedId={selectedStop?.id ?? null}
        onSelect={selectStop}
        onChange={onChange}
        onStopClick={openStop}
      />

      {selectedStop && (
        <ColorPopover
          label={stopColorLabel(gradient.stops.indexOf(selectedStop))}
          anchor={anchorFor(selectedStop.id)}
          onClose={closeStop}
          color={selectedStop.color}
          hasAlpha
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
