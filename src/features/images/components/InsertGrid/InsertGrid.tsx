import {
  INSERT_OPTION_IDS,
  type InsertOptionId,
} from "../../constants/insertOptions";
import type { InsertTheme } from "../../constants/insertThemes";
import styles from "./InsertGrid.module.css";

export interface InsertOption {
  onSelect: () => void;
  disabled?: boolean;
}

/** Lo que hace cada opción. La que falta no sale (el audio, en un video). */
export type InsertOptions = Partial<Record<InsertOptionId, InsertOption>>;

export interface InsertGridProps {
  options: InsertOptions;
  theme: InsertTheme;
  /** Se eligió una: quien la recibe decide cuándo llamar a su `onSelect`. */
  onChoose: (option: InsertOption) => void;
}

/**
 * Las opciones del menú «Insertar», cada una un botón con su dibujo. El sitio
 * de cada una es siempre el mismo; `theme` cambia cómo se ven.
 */
const InsertGrid = ({ options, theme, onChoose }: InsertGridProps) => (
  <div className={styles.grid} data-theme={theme.id}>
    {INSERT_OPTION_IDS.map((id) => {
      const option = options[id];
      if (!option) return null;
      return (
        <button
          key={id}
          type="button"
          className={styles.option}
          data-option={id}
          // Sin audio debajo, el clima ocupa también su sitio: no queda hueco.
          data-tall={(id === "weather" && !options.audio) || undefined}
          disabled={option.disabled}
          onClick={() => onChoose(option)}
        >
          <theme.Tile optionId={id} />
        </button>
      );
    })}
  </div>
);

export default InsertGrid;
