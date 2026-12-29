import { useId } from "react";
import { ColorSwatches } from "../../../../components/ui/ColorSwatches";
import { PHOTO_FRAME_PAINTERS } from "../../../../editor/elements/photoFrame/drawPhotoFrame";
import { STICKER_COLORS } from "../../../../editor/elements/timeDate/timeDateTones";
import type { PhotoFrameElement } from "../../../../editor/model/types";
import { editorStore } from "../../../../editor/store/editorStore";
import {
  PHOTO_FRAME_COLOR_NAMES,
  PHOTO_FRAME_TEXTS,
} from "../../constants/photoFrameTexts";
import styles from "./FrameColorPicker.module.css";

/** «Color»: los tres colores del marco, un círculo cada uno. */
const FrameColorPicker = ({ frame }: { frame: PhotoFrameElement }) => {
  const headingId = useId();
  const { swatches } = PHOTO_FRAME_PAINTERS[frame.design];
  const names = PHOTO_FRAME_COLOR_NAMES[frame.design];
  return (
    <section className={styles.picker} aria-labelledby={headingId}>
      <h3 id={headingId} className={styles.heading}>
        {PHOTO_FRAME_TEXTS.color}
      </h3>
      <ColorSwatches
        labelledBy={headingId}
        swatches={STICKER_COLORS.map((color) => ({
          value: color,
          name: names[color],
          background: swatches[color],
        }))}
        value={frame.color}
        onChange={(color) =>
          editorStore.getState().editElement(frame.id, { color })
        }
      />
    </section>
  );
};

export default FrameColorPicker;
