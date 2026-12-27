import { Calendar, Clock } from "lucide-react";
import { useState } from "react";
import { Panel } from "../../../../components/ui/Panel";
import { Segmented } from "../../../../components/ui/Segmented";
import type { TimeElement } from "../../../../editor/model/types";
import { useSheetInset } from "../../../../editor/stage/useSheetInset";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectEditingTimeDate } from "../../../../editor/store/selectors";
import { DESKTOP_QUERY, useMediaQuery } from "../../../../hooks/useMediaQuery";
import {
  TIME_DATE_TEXTS,
  TIME_FORMAT_ITEMS,
  TIME_MOVEMENT_ITEMS,
} from "../../constants/timeDateTexts";
import { editTimeDate } from "../../../../editor/stage/editTimeDate";
import DateField from "../DateField/DateField";
import StickerColorPicker from "../StickerColorPicker/StickerColorPicker";
import StickerDesignPicker from "../StickerDesignPicker/StickerDesignPicker";
import TimeDatePreview from "../TimeDatePreview/TimeDatePreview";
import TimeField from "../TimeField/TimeField";
import styles from "./TimeDatePanel.module.css";

/** «Formato» y «Movimiento», uno al lado del otro (solo en la hora). */
const TimeOptions = ({ time }: { time: TimeElement }) => (
  <div className={styles.options}>
    <div className={styles.option}>
      <span className={styles.label} aria-hidden="true">
        {TIME_DATE_TEXTS.format}
      </span>
      <Segmented
        label={TIME_DATE_TEXTS.format}
        size="sm"
        value={time.isTwelveHour ? "12" : "24"}
        onChange={(format) =>
          editTimeDate(time, { isTwelveHour: format === "12" })
        }
        items={TIME_FORMAT_ITEMS}
        className={styles.segmented}
      />
    </div>
    <div className={styles.option}>
      <span className={styles.label} aria-hidden="true">
        {TIME_DATE_TEXTS.movement}
      </span>
      <Segmented
        label={TIME_DATE_TEXTS.movement}
        size="sm"
        value={time.isAnimated ? "animated" : "still"}
        onChange={(movement) =>
          editorStore.getState().editElement(time.id, {
            isAnimated: movement === "animated",
          })
        }
        items={TIME_MOVEMENT_ITEMS}
        className={styles.segmented}
      />
    </div>
  </div>
);

/**
 * El panel «Hora» o «Fecha» del sticker que se edita: la vista previa, la
 * hora o la fecha, el formato y el movimiento (solo en la hora), el color y
 * el diseño. Mientras está abierto, el sticker del lienzo se queda quieto
 * (como todo con un panel abierto) y se mueve la vista previa. En el móvil,
 * el documento se achica encima de la hoja para que se vea el sticker.
 */
const TimeDatePanel = () => {
  const element = useEditorStore(selectEditingTimeDate);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [body, setBody] = useState<HTMLDivElement | null>(null);
  useSheetInset(isDesktop ? null : body);
  // Al cerrarse, el panel sigue con su título mientras se va.
  const [isTime, setIsTime] = useState(true);
  if (element && (element.whatTask === "time") !== isTime) {
    setIsTime(element.whatTask === "time");
  }

  return (
    <Panel
      open={element !== null}
      onOpenChange={(open) =>
        !open && editorStore.getState().stopTimeDateEditing()
      }
      title={isTime ? TIME_DATE_TEXTS.timeTitle : TIME_DATE_TEXTS.dateTitle}
      icon={isTime ? Clock : Calendar}
      isCompactSheet
    >
      {element && (
        <div ref={setBody} className={styles.body}>
          <div className={styles.top}>
            <TimeDatePreview element={element} />
            <div className={styles.field}>
              {element.whatTask === "time" ? (
                <TimeField key={element.id} time={element} />
              ) : (
                <DateField key={element.id} date={element} />
              )}
            </div>
          </div>
          {element.whatTask === "time" && <TimeOptions time={element} />}
          <StickerColorPicker element={element} />
          <StickerDesignPicker element={element} />
        </div>
      )}
    </Panel>
  );
};

export default TimeDatePanel;
