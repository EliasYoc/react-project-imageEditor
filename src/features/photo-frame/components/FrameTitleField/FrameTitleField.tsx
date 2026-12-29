import { useId } from "react";
import type { PhotoFrameElement } from "../../../../editor/model/types";
import { editorStore } from "../../../../editor/store/editorStore";
import {
  MAX_TITLE_LENGTH,
  PHOTO_FRAME_TEXTS,
} from "../../constants/photoFrameTexts";
import styles from "./FrameTitleField.module.css";

/** Lo que se escribe seguido es un solo paso del historial. */
const TITLE_MERGE_KEY = "photo-frame-title";

/** «Título»: vacío, no sale en el marco. */
const FrameTitleField = ({ frame }: { frame: PhotoFrameElement }) => {
  const inputId = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        {PHOTO_FRAME_TEXTS.title}
      </label>
      <input
        id={inputId}
        className={styles.input}
        type="text"
        autoComplete="off"
        maxLength={MAX_TITLE_LENGTH}
        placeholder={PHOTO_FRAME_TEXTS.noTitle}
        value={frame.title}
        onChange={(event) =>
          editorStore
            .getState()
            .editElement(
              frame.id,
              { title: event.target.value },
              TITLE_MERGE_KEY
            )
        }
      />
    </div>
  );
};

export default FrameTitleField;
