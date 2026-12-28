import { ToggleGroup } from "radix-ui";
import { useId } from "react";
import {
  DATE_DESIGNS,
  TIME_DESIGNS,
} from "../../../../editor/elements/timeDate/timeDateTones";
import type { DateElement, TimeElement } from "../../../../editor/model/types";
import { editTimeDate } from "../../../../editor/stage/editTimeDate";
import {
  DATE_DESIGN_LABELS,
  TIME_DATE_TEXTS,
  TIME_DESIGN_LABELS,
} from "../../constants/timeDateTexts";
import TimeDateThumbnail from "../TimeDateThumbnail/TimeDateThumbnail";
import styles from "./StickerDesignPicker.module.css";

type TimeDateElement = TimeElement | DateElement;

/** Los diseños del tipo del sticker, con su nombre y el sticker de su card: primer color y quieto. */
const designCards = (element: TimeDateElement) =>
  element.whatTask === "time"
    ? TIME_DESIGNS.map((design) => ({
        design,
        label: TIME_DESIGN_LABELS[design],
        sticker: { ...element, design, color: 0, isAnimated: false } as const,
      }))
    : DATE_DESIGNS.map((design) => ({
        design,
        label: DATE_DESIGN_LABELS[design],
        sticker: { ...element, design, color: 0 } as const,
      }));

/** Cambia el diseño sin mover el centro del sticker (cada diseño mide distinto). */
const chooseDesign = (element: TimeDateElement, value: string) => {
  if (element.whatTask === "time") {
    const design = TIME_DESIGNS.find((candidate) => candidate === value);
    if (design) editTimeDate(element, { design });
  } else {
    const design = DATE_DESIGNS.find((candidate) => candidate === value);
    if (design) editTimeDate(element, { design });
  }
};

/** «Diseño»: los 8 diseños en una rejilla de 4 × 2, cada uno con su card. */
const StickerDesignPicker = ({ element }: { element: TimeDateElement }) => {
  const headingId = useId();
  return (
    <section className={styles.picker} aria-labelledby={headingId}>
      <h3 id={headingId} className={styles.heading}>
        {TIME_DATE_TEXTS.design}
      </h3>
      <ToggleGroup.Root
        type="single"
        aria-labelledby={headingId}
        className={styles.designs}
        value={element.design}
        // Volver a pulsar el elegido no lo deselecciona (llegaría "").
        onValueChange={(design) => design && chooseDesign(element, design)}
      >
        {designCards(element).map(({ design, label, sticker }) => (
          <ToggleGroup.Item
            key={design}
            value={design}
            className={styles.design}
          >
            <span className={styles.card}>
              <TimeDateThumbnail sticker={sticker} />
            </span>
            <span className={styles.label}>{label}</span>
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </section>
  );
};

export default StickerDesignPicker;
