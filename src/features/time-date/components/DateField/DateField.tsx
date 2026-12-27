import { useId, useState } from "react";
import type { DateElement } from "../../../../editor/model/types";
import {
  TIME_DATE_FIELD_MERGE_KEY,
  TIME_DATE_TEXTS,
} from "../../constants/timeDateTexts";
import { editTimeDate } from "../../../../editor/stage/editTimeDate";
import {
  MAX_YEAR,
  MIN_YEAR,
  dateFromInput,
  dateInputValue,
  dateToday,
} from "../../utils/timeDateFields";
import ResetToNowButton from "../ResetToNowButton/ResetToNowButton";
import styles from "./DateField.module.css";

const MIN_DATE = dateInputValue({ year: MIN_YEAR, month: 1, day: 1 });
const MAX_DATE = dateInputValue({ year: MAX_YEAR, month: 12, day: 31 });

/**
 * «Fecha»: el calendario del propio móvil o navegador, de 1900 a 2100, y
 * «Hoy». Lo escrito se queda en el campo mientras se escribe (al teclear el
 * año, el navegador manda «0002»): el sticker solo cambia con una fecha
 * válida, y al salir el campo vuelve a la del sticker.
 */
const DateField = ({ date }: { date: DateElement }) => {
  const inputId = useId();
  const shown = dateInputValue(date);
  const [text, setText] = useState(shown);
  const [lastShown, setLastShown] = useState(shown);
  if (shown !== lastShown) {
    setLastShown(shown);
    setText(shown);
  }

  const changeDate = (value: string) => {
    setText(value);
    const fields = dateFromInput(value);
    if (!fields) return;
    setLastShown(dateInputValue(fields));
    editTimeDate(date, fields, TIME_DATE_FIELD_MERGE_KEY);
  };

  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        {TIME_DATE_TEXTS.date}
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
      <ResetToNowButton
        label={TIME_DATE_TEXTS.today}
        onClick={() => editTimeDate(date, dateToday())}
      />
    </div>
  );
};

export default DateField;
