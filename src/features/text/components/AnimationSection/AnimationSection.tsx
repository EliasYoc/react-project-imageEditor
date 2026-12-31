import { ChoiceField } from "../../../../components/ui/ChoiceField";
import { ToggleSection } from "../../../../components/ui/ToggleSection";
import { entranceUnit } from "../../../../editor/elements/textAnimation/entranceTiming";
import { countLetters } from "../../../../editor/elements/textAnimation/textSlices";
import {
  textAnimationOf,
  type TextAnimation,
  type TextElement,
} from "../../../../editor/model/types";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  ANIMATION_MAX_SECONDS,
  ANIMATION_SPEEDS,
  ANIMATION_UNITS,
  ANIMATIONS_LABEL,
  DEFAULT_TEXT_ANIMATION,
  FIXED_GOOEY_BOX_MESSAGE,
  NO_MAX_SECONDS,
  TextAnimationIcon,
} from "../../constants/textAnimations";
import { useWrittenText } from "../../hooks/useWrittenText";
import EntranceNote from "../EntranceNote/EntranceNote";
import styles from "./AnimationSection.module.css";

/**
 * «Animación», en «Fuente y estilo»: pone o quita la animación de entrada del
 * texto y cambia cómo entra. Cuál es se elige en su fila de la barra
 * (`AnimationRow`). Cada cambio se ve en la vista previa del panel.
 */
const AnimationSection = ({ text }: { text: TextElement }) => {
  const editElement = useEditorStore((state) => state.editElement);
  const letterCount = countLetters(useWrittenText(text).text);
  const { isEnabled: hasBox, isGooey } = text.background;
  const animation = text.animation ?? DEFAULT_TEXT_ANIMATION;
  const change = (patch: Partial<TextAnimation>) =>
    editElement(text.id, { animation: { ...animation, ...patch } });
  /** Por lo que entra si no se elige nada. */
  const ownUnit = entranceUnit({ ...animation, unit: null }, letterCount);

  return (
    <ToggleSection
      title={ANIMATIONS_LABEL}
      icon={TextAnimationIcon}
      isEnabled={textAnimationOf(text) !== null}
      onToggle={(isEnabled) => change({ isEnabled })}
    >
      <ChoiceField
        label="Velocidad"
        value={animation.speed}
        items={ANIMATION_SPEEDS}
        onChange={(speed) => change({ speed })}
      />
      <ChoiceField
        label="Entra por"
        value={animation.unit ?? ownUnit}
        items={ANIMATION_UNITS}
        onChange={(unit) => change({ unit: unit === ownUnit ? null : unit })}
      />
      <ChoiceField
        label="Duración máxima"
        value={String(animation.maxSeconds ?? NO_MAX_SECONDS)}
        items={ANIMATION_MAX_SECONDS}
        onChange={(value) =>
          change({
            maxSeconds: value === NO_MAX_SECONDS ? null : Number(value),
          })
        }
      />
      {hasBox && (
        <ChoiceField
          label="Caja"
          value={animation.hasGrowingBox && !isGooey ? "growing" : "fixed"}
          items={[
            { value: "fixed", label: "Fija" },
            {
              value: "growing",
              label: "Crece con el texto",
              disabled: isGooey,
            },
          ]}
          onChange={(value) => change({ hasGrowingBox: value === "growing" })}
        />
      )}
      {hasBox && isGooey && (
        <p className={styles.reason}>{FIXED_GOOEY_BOX_MESSAGE}</p>
      )}
      <EntranceNote text={text} />
    </ToggleSection>
  );
};

export default AnimationSection;
