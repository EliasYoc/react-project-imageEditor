import { Segmented } from "../../../../components/ui/Segmented";
import styles from "./FrameRateField.module.css";

const LABEL = "Fotogramas por segundo";

interface FrameRateFieldProps {
  /** Los fps que se pueden elegir, de menos a más. */
  frameRates: readonly number[];
  value: number;
  onChange: (frameRate: number) => void;
}

/** Elegir los fotogramas por segundo del video que se exporta. */
const FrameRateField = ({
  frameRates,
  value,
  onChange,
}: FrameRateFieldProps) => (
  <>
    {/* Solo a la vista: el grupo ya lleva este nombre para el lector. */}
    <span className={styles.label} aria-hidden="true">
      {LABEL}
    </span>
    <Segmented
      label={LABEL}
      size="sm"
      className={styles.choices}
      value={String(value)}
      onChange={(next) => onChange(Number(next))}
      items={frameRates.map((frameRate) => ({
        value: String(frameRate),
        label: `${frameRate} fps`,
      }))}
    />
  </>
);

export default FrameRateField;
