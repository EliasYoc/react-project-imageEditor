import { ToggleGroup } from "radix-ui";
import { useEffect, useId, useRef } from "react";
import { PHOTO_FRAME_DESIGNS } from "../../../../editor/elements/photoFrame/drawPhotoFrame";
import type { PhotoFrameElement } from "../../../../editor/model/types";
import { photoFrameDesignPatch } from "../../../../editor/stage/editPhotoFrame";
import { editorStore } from "../../../../editor/store/editorStore";
import {
  PHOTO_FRAME_LABELS,
  PHOTO_FRAME_TEXTS,
} from "../../constants/photoFrameTexts";
import { paintFrameCards } from "../../utils/paintFrameCards";
import UseInAllButton from "../UseInAllButton/UseInAllButton";
import styles from "./FrameDesignPicker.module.css";

/**
 * Los 12 marcos se repintan cuando la foto o los textos llevan este rato (en
 * ms) sin cambiar, no en cada letra ni mientras se mueve la foto.
 */
const CARDS_SETTLE_MS = 250;

interface FrameDesignPickerProps {
  frame: PhotoFrameElement;
  photo: HTMLCanvasElement | null;
}

/** «Marco»: los 12 en una rejilla, cada uno con la foto del usuario. */
const FrameDesignPicker = ({ frame, photo }: FrameDesignPickerProps) => {
  const headingId = useId();
  const gridRef = useRef<HTMLDivElement>(null);
  const hasPaintedRef = useRef(false);
  const { crop, title, photoDate, customDate, isDateShown } = frame;

  useEffect(() => {
    const canvases = gridRef.current?.querySelectorAll("canvas");
    if (!canvases || !photo) return;
    let stopPainting: (() => void) | undefined;
    const timer = setTimeout(
      () => {
        hasPaintedRef.current = true;
        stopPainting = paintFrameCards(canvases, photo, {
          title,
          photoDate,
          customDate,
          isDateShown,
        });
      },
      hasPaintedRef.current ? CARDS_SETTLE_MS : 0
    );
    return () => {
      clearTimeout(timer);
      stopPainting?.();
    };
    // `crop` también: mientras se mueve la foto, su canvas es el mismo.
  }, [photo, crop, title, photoDate, customDate, isDateShown]);

  const chooseDesign = (value: string) => {
    // Volver a pulsar el elegido no lo deselecciona (llegaría "").
    const design = PHOTO_FRAME_DESIGNS.find((candidate) => candidate === value);
    if (!design) return;
    editorStore
      .getState()
      .editElement(frame.id, photoFrameDesignPatch(frame, design));
  };

  return (
    <section className={styles.picker} aria-labelledby={headingId}>
      <div className={styles.top}>
        <h3 id={headingId} className={styles.heading}>
          {PHOTO_FRAME_TEXTS.design}
        </h3>
        <UseInAllButton frame={frame} />
      </div>
      <ToggleGroup.Root
        ref={gridRef}
        type="single"
        aria-labelledby={headingId}
        className={styles.designs}
        value={frame.design}
        onValueChange={chooseDesign}
      >
        {PHOTO_FRAME_DESIGNS.map((design) => (
          <ToggleGroup.Item
            key={design}
            value={design}
            className={styles.design}
          >
            <canvas className={styles.card} aria-hidden />
            <span className={styles.label}>{PHOTO_FRAME_LABELS[design]}</span>
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </section>
  );
};

export default FrameDesignPicker;
