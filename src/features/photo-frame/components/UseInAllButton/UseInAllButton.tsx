import { useState } from "react";
import { Button } from "../../../../components/ui/Button";
import { ConfirmDialog } from "../../../../components/ui/Dialog";
import {
  isPhotoFrameElement,
  type PhotoFrameElement,
} from "../../../../editor/model/types";
import { photoFrameDesignPatch } from "../../../../editor/stage/editPhotoFrame";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectElements } from "../../../../editor/store/selectors";
import {
  MIN_FRAMES_FOR_USE_IN_ALL,
  PHOTO_FRAME_COLOR_NAMES,
  PHOTO_FRAME_LABELS,
  PHOTO_FRAME_TEXTS,
} from "../../constants/photoFrameTexts";
import styles from "./UseInAllButton.module.css";

/** Pone el marco y el color de `frame` a los demás, en un solo paso. */
const applyToOtherFrames = ({ id, design, color }: PhotoFrameElement) => {
  const state = editorStore.getState();
  const others = selectElements(state)
    .filter(isPhotoFrameElement)
    .filter((other) => other.id !== id);
  state.editPhotoFrames(
    others.map((other) => ({
      id: other.id,
      patch: { ...photoFrameDesignPatch(other, design), color },
    }))
  );
};

/**
 * «Usar en todos», al lado de «Marco»: solo con 4 marcos o más. Pregunta
 * antes, porque cambia de golpe marcos que quizá se eligieron uno a uno.
 */
const UseInAllButton = ({ frame }: { frame: PhotoFrameElement }) => {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const count = useEditorStore(
    (state) => selectElements(state).filter(isPhotoFrameElement).length
  );
  const areAllEqual = useEditorStore((state) =>
    selectElements(state)
      .filter(isPhotoFrameElement)
      .every(
        ({ design, color }) => design === frame.design && color === frame.color
      )
  );
  if (count < MIN_FRAMES_FOR_USE_IN_ALL) return null;
  const label = PHOTO_FRAME_LABELS[frame.design];
  const colorName =
    PHOTO_FRAME_COLOR_NAMES[frame.design][frame.color].toLowerCase();
  return (
    <>
      <Button
        size="sm"
        className={styles.button}
        disabled={areAllEqual}
        onClick={() => setIsConfirmOpen(true)}
      >
        {PHOTO_FRAME_TEXTS.useInAll}
      </Button>
      <ConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        title={PHOTO_FRAME_TEXTS.confirmUseInAll}
        description={`Los ${count} marcos pasarán a ser «${label}» (${colorName}). Sus fotos, títulos y fechas no cambian. Podrás volver atrás con Deshacer.`}
        confirmLabel={PHOTO_FRAME_TEXTS.useInAll}
        onConfirm={() => applyToOtherFrames(frame)}
      />
    </>
  );
};

export default UseInAllButton;
