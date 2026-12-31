import { IconButton } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import {
  textAnimationOf,
  type TextStyle,
} from "../../../../editor/model/types";
import {
  ANIMATIONS_LABEL,
  NO_ANIMATION,
  TEXT_ANIMATIONS,
  TextAnimationIcon,
} from "../../constants/textAnimations";
import { useTextRowStore } from "../../stores/textRowStore";
import styles from "./AnimationButton.module.css";

/**
 * «Animación»: abre y cierra la fila de animaciones de entrada
 * (`AnimationRow`), encima de la barra.
 */
const AnimationButton = ({ text }: { text: Pick<TextStyle, "animation"> }) => {
  const isRowOpen = useTextRowStore((state) => state.openRow === "animation");
  const toggleRow = useTextRowStore((state) => state.toggle);
  const { label } = TEXT_ANIMATIONS[textAnimationOf(text)?.id ?? NO_ANIMATION];

  return (
    <ToolbarButton>
      <IconButton
        icon={TextAnimationIcon}
        title={ANIMATIONS_LABEL}
        aria-label={`${ANIMATIONS_LABEL}: ${label}`}
        aria-expanded={isRowOpen}
        className={styles.button}
        onClick={() => toggleRow("animation")}
      />
    </ToolbarButton>
  );
};

export default AnimationButton;
