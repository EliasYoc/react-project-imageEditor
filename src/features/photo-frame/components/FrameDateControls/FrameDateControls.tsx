import { SwitchRow } from "../../../../components/ui/SwitchRow";
import { longDate } from "../../../../editor/elements/photoFrame/frameDates";
import type { PhotoFrameElement } from "../../../../editor/model/types";
import {
  editorStore,
  type PhotoFramePatch,
} from "../../../../editor/store/editorStore";
import { DateInput } from "../../../time-date";
import { PHOTO_FRAME_TEXTS } from "../../constants/photoFrameTexts";
import styles from "./FrameDateControls.module.css";

/** Lo que se escribe seguido en la fecha es un solo paso del historial. */
const DATE_MERGE_KEY = "photo-frame-date";

/**
 * «Mostrar la fecha»: la que trae la foto solo se muestra o se esconde. Si no
 * la trae, la pone el usuario.
 */
const FrameDateControls = ({ frame }: { frame: PhotoFrameElement }) => {
  const { id, photoDate, customDate, isDateShown } = frame;
  const edit = (patch: PhotoFramePatch, mergeKey?: string) =>
    editorStore.getState().editElement(id, patch, mergeKey);
  return (
    <div className={styles.controls}>
      <SwitchRow
        label={PHOTO_FRAME_TEXTS.showDate}
        hint={photoDate ? longDate(photoDate) : PHOTO_FRAME_TEXTS.noPhotoDate}
        checked={isDateShown}
        onCheckedChange={(checked) => edit({ isDateShown: checked })}
      />
      {!photoDate && isDateShown && (
        <DateInput
          label={PHOTO_FRAME_TEXTS.date}
          date={customDate}
          onChange={(day) => edit({ customDate: day }, DATE_MERGE_KEY)}
          onClear={() => edit({ customDate: null }, DATE_MERGE_KEY)}
        />
      )}
    </div>
  );
};

export default FrameDateControls;
