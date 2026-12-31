import { useDeferredValue } from "react";
import { textEntranceTiming } from "../../../../editor/elements/textAnimation/entranceEnd";
import type { TextElement } from "../../../../editor/model/types";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { formatSeconds } from "../../../../lib/formatTime";
import { NO_ANIMATION, TEXT_ANIMATIONS } from "../../constants/textAnimations";
import { useWrittenText } from "../../hooks/useWrittenText";
import styles from "./EntranceNote.module.css";

/** Cuánto tarda en entrar el texto con sus ajustes: «Pop entra en 2,6 s». */
const EntranceNote = ({ text }: { text: TextElement }) => {
  // Hay que medir el texto, que si es largo cuesta: que no frene los sliders.
  const written = useDeferredValue(useWrittenText(text));
  const canvasSize = useEditorStore((state) => state.canvasSize);
  const timing = textEntranceTiming(written, canvasSize);
  if (!timing || !written.text.trim()) return null;
  const { label } = TEXT_ANIMATIONS[written.animation?.id ?? NO_ANIMATION];

  return (
    <p className={styles.note} role="status">
      {label} entra en {formatSeconds(timing.arrivedAt)}
    </p>
  );
};

export default EntranceNote;
