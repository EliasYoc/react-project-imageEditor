import { useId, useState, type ReactNode } from "react";
import type { CalendarDay } from "../../../../editor/model/types";
import {
  MAX_YEAR,
  MIN_YEAR,
  dateFromInput,
  dateInputValue,
} from "../../utils/timeDateFields";
import styles from "./DateInput.module.css";

const MIN_DATE = dateInputValue({ year: MIN_YEAR, month: 1, day: 1 });
const MAX_DATE = dateInputValue({ year: MAX_YEAR, month: 12, day: 31 });

interface DateInputProps {
  label: string;
  /** null: todavía no hay ninguna. */
  date: CalendarDay | null;
  /** Solo recibe fechas válidas. */
  onChange: (date: CalendarDay) => void;
  /** Al vaciar el campo. Sin él, al salir vuelve la fecha que había. */
  onClear?: () => void;
  /** Debajo del campo (p. ej. «Hoy»). */
  children?: ReactNode;
}

/**
 * Un día, con el calendario del propio móvil o navegador, de 1900 a 2100. Lo
 * escrito se queda en el campo mientras se escribe (al teclear el año, el
 * navegador manda «0002»): fuera solo salen fechas válidas, y al dejar el
 * campo vuelve a la que había.
 */
const DateInput = ({
  label,
  date,
  onChange,
  onClear,
  children,
}: DateInputProps) => {
  const inputId = useId();
  const shown = date ? dateInputValue(date) : "";
  const [text, setText] = useState(shown);
  const [lastShown, setLastShown] = useState(shown);
  if (shown !== lastShown) {
    setLastShown(shown);
    setText(shown);
  }

  const changeDate = (value: string) => {
    setText(value);
    const fields = dateFromInput(value);
    if (fields) {
      setLastShown(dateInputValue(fields));
      onChange(fields);
    } else if (value === "") {
      onClear?.();
    }
  };

  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
      </label>
      <input
        id={inputId}
        className={styles.input}
        type="date"
        min={MIN_DATE}
        max={MAX_DATE}
        value={text}
        onChange={(event) => changeDate(event.target.value)}
        onBlur={() => setText(shown)}
      />
      {children}
    </div>
  );
};

export default DateInput;
