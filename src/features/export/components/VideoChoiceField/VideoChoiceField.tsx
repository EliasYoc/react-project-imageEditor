import { Segmented } from "../../../../components/ui/Segmented";
import styles from "./VideoChoiceField.module.css";

interface VideoChoice {
  value: number;
  label: string;
  /** El nombre para el lector de pantalla, si el texto abrevia («15 s»). */
  accessibleLabel?: string;
}

interface VideoChoiceFieldProps {
  /** Lo que se elige (p. ej. «Duración»). */
  label: string;
  /** Las opciones, de menos a más. */
  choices: readonly VideoChoice[];
  value: number;
  onChange: (value: number) => void;
}

/** Elegir un número del video que se exporta: su duración o sus fps. */
const VideoChoiceField = ({
  label,
  choices,
  value,
  onChange,
}: VideoChoiceFieldProps) => (
  <>
    {/* Solo a la vista: el grupo ya lleva este nombre para el lector. */}
    <span className={styles.label} aria-hidden="true">
      {label}
    </span>
    <Segmented
      label={label}
      size="sm"
      className={styles.choices}
      value={String(value)}
      onChange={(next) => onChange(Number(next))}
      items={choices.map((choice) => ({
        ...choice,
        value: String(choice.value),
      }))}
    />
  </>
);

export default VideoChoiceField;
