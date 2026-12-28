import { useId, useState, type KeyboardEvent } from "react";
import { Segmented } from "../../../../components/ui/Segmented";
import {
  hourText,
  minuteText,
} from "../../../../editor/elements/timeDate/timeDateFormat";
import type { TimeElement } from "../../../../editor/model/types";
import {
  TIME_DATE_FIELD_MERGE_KEY,
  TIME_DATE_TEXTS,
  TIME_PERIOD_ITEMS,
} from "../../constants/timeDateTexts";
import { editTimeDate } from "../../../../editor/stage/editTimeDate";
import {
  MAX_MINUTE,
  hourFromField,
  isAllowedFieldText,
  maxHourInField,
  minuteFromField,
  timeNow,
} from "../../utils/timeDateFields";
import ResetToNowButton from "../ResetToNowButton/ResetToNowButton";
import styles from "./TimeField.module.css";

/**
 * Lo escrito en un campo de dos cifras: sigue lo que muestra el sticker si
 * cambia desde fuera (deshacer, «Ahora», el formato), pero no mientras se
 * escribe («9» no pasa a «09» a medio escribir «09»).
 */
const useFieldText = (shown: string) => {
  const [text, setText] = useState(shown);
  const [lastShown, setLastShown] = useState(shown);
  if (shown !== lastShown) {
    setLastShown(shown);
    setText(shown);
  }
  return {
    text,
    /** Lo escrito, y lo que mostrará el sticker con ello. */
    write: (next: string, nextShown: string) => {
      setText(next);
      setLastShown(nextShown);
    },
    /** Al salir del campo, lo que muestra el sticker (si se dejó vacío, el último número). */
    reset: () => setText(shown),
  };
};

/** Escribe sin salirse: Intro cierra el teclado. */
const blurOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === "Enter") event.currentTarget.blur();
};

/**
 * «Hora»: la hora y los minutos (solo números válidos: de 1 a 12 o de 0 a 23
 * según el formato, y de 0 a 59), «Ahora» y, en 12 h, «a. m. | p. m.». Lo
 * que se escribe seguido es un solo paso del historial.
 */
const TimeField = ({ time }: { time: TimeElement }) => {
  const hourId = useId();
  const hour = useFieldText(hourText(time));
  const minute = useFieldText(minuteText(time));
  const isAfternoon = time.hour >= 12;

  const changeHour = (text: string) => {
    if (!isAllowedFieldText(text, maxHourInField(time.isTwelveHour))) return;
    const next = hourFromField(text, time.isTwelveHour, isAfternoon);
    hour.write(
      text,
      next === null ? hourText(time) : hourText({ ...time, hour: next })
    );
    if (next !== null) {
      editTimeDate(time, { hour: next }, TIME_DATE_FIELD_MERGE_KEY);
    }
  };

  const changeMinute = (text: string) => {
    if (!isAllowedFieldText(text, MAX_MINUTE)) return;
    const next = minuteFromField(text);
    minute.write(
      text,
      next === null ? minuteText(time) : minuteText({ ...time, minute: next })
    );
    if (next !== null) {
      editTimeDate(time, { minute: next }, TIME_DATE_FIELD_MERGE_KEY);
    }
  };

  return (
    <div className={styles.field}>
      <label htmlFor={hourId} className={styles.label}>
        {TIME_DATE_TEXTS.hour}
      </label>
      <div className={styles.row}>
        <input
          id={hourId}
          className={styles.input}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          value={hour.text}
          onChange={(event) => changeHour(event.target.value)}
          onBlur={hour.reset}
          onKeyDown={blurOnEnter}
        />
        <span className={styles.colon} aria-hidden="true">
          :
        </span>
        <input
          className={styles.input}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          aria-label={TIME_DATE_TEXTS.minutes}
          value={minute.text}
          onChange={(event) => changeMinute(event.target.value)}
          onBlur={minute.reset}
          onKeyDown={blurOnEnter}
        />
        <ResetToNowButton
          label={TIME_DATE_TEXTS.now}
          onClick={() => editTimeDate(time, timeNow())}
        />
      </div>
      {time.isTwelveHour && (
        <Segmented
          label={TIME_DATE_TEXTS.period}
          size="sm"
          value={isAfternoon ? "afternoon" : "morning"}
          onChange={(period) =>
            editTimeDate(time, {
              hour: (time.hour % 12) + (period === "afternoon" ? 12 : 0),
            })
          }
          items={TIME_PERIOD_ITEMS}
          className={styles.period}
        />
      )}
    </div>
  );
};

export default TimeField;
