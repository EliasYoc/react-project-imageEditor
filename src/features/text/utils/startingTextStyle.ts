import {
  mainTextColor,
  textDesignOf,
  withTextDesign,
} from "../../../editor/elements/textDesign";
import { createDefaultTextStyle } from "../../../editor/model/factories";
import type {
  TextAnimation,
  TextAnimationId,
  TextElement,
  TextStyle,
} from "../../../editor/model/types";
import { isDeepEqual } from "../../../lib/isDeepEqual";
import { DEFAULT_TEXT_ANIMATION } from "../constants/textAnimations";

/** La animación con los ajustes de partida, puesta solo si se eligió en la barra. */
const startingAnimation = (
  { id }: TextAnimation,
  barAnimationId: TextAnimationId | null
): TextAnimation => ({
  ...DEFAULT_TEXT_ANIMATION,
  isEnabled: barAnimationId !== null,
  id: barAnimationId ?? id,
});

/**
 * Los ajustes de «Fuente y estilo» como si el panel no se hubiera usado: lo
 * que se eligió en la barra (`barStyle`) y, lo demás, como en un texto nuevo.
 * Lo que no está en ese panel no se toca: el grosor, la alineación, el tamaño
 * y los efectos de la caja («Fondo líquido» y «Fondo desenfocado»; la
 * intensidad y la opacidad de este sí vuelven a las de un texto nuevo).
 */
export const startingTextStyle = (text: TextElement): Partial<TextStyle> => {
  const start = createDefaultTextStyle();
  const { stroke, shadow, background } = start;
  const {
    fontId = start.fontId,
    hasStroke = stroke.isEnabled,
    hasShadow = shadow.isEnabled,
    design = textDesignOf(start),
    mainColor = mainTextColor(start),
    animationId = null,
  } = text.barStyle ?? {};
  const { isGooey, isBlurred } = text.background;
  return withTextDesign(
    {
      fontId,
      lineHeight: start.lineHeight,
      letterSpacing: start.letterSpacing,
      color: start.color,
      customColor: start.customColor,
      gradient: start.gradient,
      isMainColorInText: start.isMainColorInText,
      stroke: { ...stroke, isEnabled: hasStroke },
      shadow: { ...shadow, isEnabled: hasShadow },
      background: { ...background, isGooey, isBlurred },
      ...(text.animation && {
        animation: startingAnimation(text.animation, animationId),
      }),
    },
    design,
    mainColor
  );
};

/** Si no hay nada cambiado desde el panel: «Restablecer» no haría nada. */
export const hasStartingStyle = (text: TextElement) =>
  isDeepEqual({ ...text, ...startingTextStyle(text) }, text);
