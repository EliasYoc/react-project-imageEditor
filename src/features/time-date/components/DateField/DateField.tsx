import type { DateElement } from "../../../../editor/model/types";
import { editTimeDate } from "../../../../editor/stage/editTimeDate";
import {
  TIME_DATE_FIELD_MERGE_KEY,
  TIME_DATE_TEXTS,
} from "../../constants/timeDateTexts";
import { dateToday } from "../../utils/timeDateFields";
import DateInput from "../DateInput/DateInput";
import ResetToNowButton from "../ResetToNowButton/ResetToNowButton";

/** «Fecha», del sticker de fecha, y «Hoy». */
const DateField = ({ date }: { date: DateElement }) => (
  <DateInput
    label={TIME_DATE_TEXTS.date}
    date={date}
    onChange={(day) => editTimeDate(date, day, TIME_DATE_FIELD_MERGE_KEY)}
  >
    <ResetToNowButton
      label={TIME_DATE_TEXTS.today}
      onClick={() => editTimeDate(date, dateToday())}
    />
  </DateInput>
);

export default DateField;
