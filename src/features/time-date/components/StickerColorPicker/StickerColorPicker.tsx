import { ToggleGroup } from "radix-ui";
import { useId } from "react";
import {
  DATE_SWATCHES,
  STICKER_COLORS,
  TIME_SWATCHES,
} from "../../../../editor/elements/timeDate/timeDateTones";
import type { DateElement, TimeElement } from "../../../../editor/model/types";
import { editorStore } from "../../../../editor/store/editorStore";
import {
  DATE_COLOR_NAMES,
  TIME_COLOR_NAMES,
  TIME_DATE_TEXTS,
} from "../../constants/timeDateTexts";
import styles from "./StickerColorPicker.module.css";

/** Los círculos de los tres colores del diseño del sticker, con su nombre. */
const swatchesOf = (element: TimeElement | DateElement) =>
  element.whatTask === "time"
    ? {
        colors: TIME_SWATCHES[element.design],
        names: TIME_COLOR_NAMES[element.design],
      }
    : {
        colors: DATE_SWATCHES[element.design],
        names: DATE_COLOR_NAMES[element.design],
      };

/**
 * «Color»: los tres colores del diseño, un círculo cada uno. Es un grupo en
 * el que se elige uno, y se pasa de uno a otro con las flechas.
 */
const StickerColorPicker = ({
  element,
}: {
  element: TimeElement | DateElement;
}) => {
  const headingId = useId();
  const { colors, names } = swatchesOf(element);
  return (
    <section className={styles.picker} aria-labelledby={headingId}>
      <h3 id={headingId} className={styles.heading}>
        {TIME_DATE_TEXTS.color}
      </h3>
      <ToggleGroup.Root
        type="single"
        aria-labelledby={headingId}
        className={styles.colors}
        value={String(element.color)}
        onValueChange={(value) => {
          const color = STICKER_COLORS.find((index) => String(index) === value);
          if (color !== undefined) {
            editorStore.getState().editElement(element.id, { color });
          }
        }}
      >
        {STICKER_COLORS.map((color) => (
          <ToggleGroup.Item
            key={color}
            value={String(color)}
            aria-label={names[color]}
            className={styles.swatch}
            style={{ background: colors[color] }}
          />
        ))}
      </ToggleGroup.Root>
    </section>
  );
};

export default StickerColorPicker;
