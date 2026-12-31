import {
  textAnimationOf,
  type TextAnimation,
  type TextElement,
} from "../../../../editor/model/types";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  ANIMATIONS_LABEL,
  DEFAULT_TEXT_ANIMATION,
  NO_ANIMATION,
  TEXT_ANIMATIONS,
  type TextAnimationChoice,
} from "../../constants/textAnimations";
import { usePlayAnimation } from "../../hooks/usePlayAnimation";
import WheelRow, { type WheelRowItem } from "../WheelRow/WheelRow";
import styles from "./AnimationRow.module.css";

const CHOICES = Object.keys(TEXT_ANIMATIONS) as TextAnimationChoice[];

const ITEMS: readonly WheelRowItem<TextAnimationChoice>[] = CHOICES.map(
  (id) => {
    const { label, icon: Icon } = TEXT_ANIMATIONS[id];
    // «Sin animación» es solo un icono: el nombre lo dice `label`.
    const isIconOnly = id === NO_ANIMATION;
    return {
      id,
      label: isIconOnly ? label : undefined,
      content: (
        <span className={styles.content}>
          <Icon size="1.125rem" aria-hidden />
          {!isIconOnly && label}
        </span>
      ),
    };
  }
);

/**
 * La fila de animaciones de entrada del texto. La abre «Animación». Al elegir
 * una se ve una vez; pulsar la elegida la repite.
 */
const AnimationRow = ({ text }: { text: TextElement }) => {
  const editElement = useEditorStore((state) => state.editElement);
  const { play, playWhenSettled } = usePlayAnimation(text.id);

  const choose = (choice: TextAnimationChoice) => {
    const previous = text.animation ?? DEFAULT_TEXT_ANIMATION;
    const animation: TextAnimation =
      choice === NO_ANIMATION
        ? { ...previous, isEnabled: false }
        : // Cada una entra por lo suyo; la velocidad y la duración se quedan.
          { ...previous, isEnabled: true, id: choice, unit: null };
    playWhenSettled();
    // Un gesto pasa por varias animaciones, pero es un solo paso del historial.
    editElement(
      text.id,
      {
        animation,
        barStyle: { animationId: choice === NO_ANIMATION ? null : choice },
      },
      `animation-row:${text.id}`
    );
  };

  return (
    <WheelRow
      label={ANIMATIONS_LABEL}
      items={ITEMS}
      chosenId={textAnimationOf(text)?.id ?? NO_ANIMATION}
      textId={text.id}
      onPick={choose}
      onItemClick={play}
    />
  );
};

export default AnimationRow;
