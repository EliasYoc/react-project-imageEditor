import type {
  Rgba,
  TextBackground,
  TextDesign,
  TextStyle,
} from "../model/types";
import { isSameRgb, paintedTextColor } from "./boxTextColor";
import { partnerColor } from "./partnerColor";

/** Lo que cambia el diseño de un texto. */
export type TextDesignStyle = Pick<
  TextStyle,
  "color" | "customColor" | "gradient" | "background" | "isMainColorInText"
>;

export const textDesignOf = ({
  background,
  isMainColorInText,
}: Pick<TextStyle, "background" | "isMainColorInText">): TextDesign => {
  if (!background.isEnabled) return "textOnly";
  return isMainColorInText ? "coloredText" : "coloredBox";
};

/** El color principal, esté donde esté. Sin transparencia. */
export const mainTextColor = (style: TextDesignStyle): Rgba => ({
  ...(textDesignOf(style) === "coloredBox"
    ? style.background.color
    : paintedTextColor(style)),
  a: 1,
});

/** La caja con otro color y su opacidad de siempre. */
const paintBox = (
  background: TextBackground,
  { r, g, b }: Rgba
): TextBackground => ({
  ...background,
  color: { r, g, b, a: background.color.a },
});

/**
 * El color que acompaña al principal, si se eligió a mano en «Fuente y
 * estilo»; null si es el automático (`partnerColor`). Sin caja, es el que
 * tendrá la caja al ponerla.
 */
const handPickedPartner = (style: TextDesignStyle): Rgba | null => {
  if (textDesignOf(style) === "coloredBox") return style.customColor;
  const { color } = style.background;
  return isSameRgb(color, partnerColor(mainTextColor(style))) ? null : color;
};

/**
 * Lo que cambia al pasar a otro diseño: el color principal se queda y va a su
 * nuevo sitio, y su pareja, al otro. Si la pareja se eligió a mano, los dos
 * colores se intercambian. Un degradado sigue en las letras: solo cambia la
 * caja (y no guarda la pareja elegida a mano).
 */
export const textDesignPatch = (
  style: TextDesignStyle,
  design: TextDesign
): Partial<TextStyle> => {
  const { background } = style;
  const main = mainTextColor(style);
  const partner = handPickedPartner(style);
  if (design === "coloredBox") {
    return {
      isMainColorInText: false,
      color: partnerColor(main),
      customColor: partner && !style.gradient ? { ...partner, a: 1 } : null,
      background: { ...paintBox(background, main), isEnabled: true },
    };
  }
  return {
    isMainColorInText: design === "coloredText",
    // Si ya estaba en las letras, sigue como estaba: también como «Color propio».
    ...(textDesignOf(style) === "coloredBox" && {
      color: main,
      customColor: null,
    }),
    background: {
      ...paintBox(background, partner ?? partnerColor(main)),
      isEnabled: design === "coloredText",
    },
  };
};

/**
 * Lo que cambia la casilla «Caja de fondo». Al quitarla se recuerda si el
 * color principal iba en las letras, para volver a ponerla igual.
 *
 * Con «Color propio», las letras no cambian: solo se esconde o se ve la caja.
 */
export const boxTogglePatch = (
  style: TextDesignStyle,
  isEnabled: boolean
): Partial<TextStyle> => {
  const { isMainColorInText } = style;
  const background = { ...style.background, isEnabled };
  if (style.customColor && !style.gradient) {
    // Si la caja escondida va a juego con las letras, el principal es el suyo.
    const isBoxPartner =
      !style.background.isEnabled && !handPickedPartner(style);
    return {
      background,
      isMainColorInText: isMainColorInText || isBoxPartner,
    };
  }
  const design = textDesignOf({ isMainColorInText, background });
  return { ...textDesignPatch(style, design), isMainColorInText };
};

/**
 * Lo que cambia al elegir el color principal. Su pareja se calcula otra vez,
 * salvo que se eligiera a mano y se vea.
 *
 * Si va en las letras, quita el «Color propio». El degradado, solo sin caja:
 * con ella se nota en la caja; sin ella, elegir un color no haría nada.
 */
export const mainColorPatch = (
  style: TextDesignStyle,
  main: Rgba
): Partial<TextStyle> => {
  const { background } = style;
  const partner = partnerColor(main);
  switch (textDesignOf(style)) {
    case "coloredBox":
      return { color: partner, background: paintBox(background, main) };
    case "textOnly":
      return {
        color: main,
        customColor: null,
        gradient: null,
        background: paintBox(background, partner),
      };
    case "coloredText": {
      const keepsBox = !style.gradient && handPickedPartner(style) !== null;
      return {
        color: main,
        customColor: null,
        background: keepsBox ? background : paintBox(background, partner),
      };
    }
  }
};

/**
 * Al cambiar el color de la caja, las letras cambian solas para ir a juego. No
 * si llevan el color principal, un «Color propio» o un degradado.
 */
export const isTextMatchedToBox = (style: TextDesignStyle): boolean =>
  textDesignOf(style) === "coloredBox" && !style.customColor && !style.gradient;

/**
 * Lo que cambia al elegir el color (o la opacidad) de la caja en «Fuente y
 * estilo». Si es el principal, las letras llevan su pareja; si no, solo cambia
 * la caja.
 */
export const boxColorPatch = (
  style: TextDesignStyle,
  background: TextBackground
): Partial<TextStyle> =>
  textDesignOf(style) === "coloredBox"
    ? { background, color: partnerColor(background.color) }
    : { background };

/**
 * Lo que cambia al poner o quitar el «Color propio» o el «Degradado» de las
 * letras (uno a la vez). Si las letras llevan el color principal, la caja
 * sigue con su pareja, salvo que se eligiera a mano y se vea.
 */
export const textFillPatch = (
  style: TextDesignStyle,
  { customColor, gradient }: Pick<TextStyle, "customColor" | "gradient">
): Partial<TextStyle> => {
  const design = textDesignOf(style);
  if (design === "coloredBox") return { customColor, gradient };
  // Debajo de un degradado se guarda el color que tenían, que sigue siendo el
  // principal.
  const color = gradient ? mainTextColor(style) : style.color;
  const keepsBox =
    design === "coloredText" && handPickedPartner(style) !== null;
  return {
    color,
    customColor,
    gradient,
    background: keepsBox
      ? style.background
      : paintBox(style.background, partnerColor(customColor ?? color)),
  };
};

/** `style` con ese diseño y ese color principal, y todo lo demás automático. */
export const withTextDesign = <Style extends TextDesignStyle>(
  style: Style,
  design: TextDesign,
  main: Rgba
): Style => {
  const textOnly = {
    ...style,
    background: { ...style.background, isEnabled: false },
  };
  const colored = { ...textOnly, ...mainColorPatch(textOnly, main) };
  return { ...colored, ...textDesignPatch(colored, design) };
};
