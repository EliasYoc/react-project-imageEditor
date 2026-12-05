import type { CSSProperties } from "react";
import { rgbaToCss } from "../model/color";
import type { TextStyle } from "../model/types";

type EffectsStyle = Pick<
  TextStyle,
  "fontSize" | "stroke" | "shadow" | "gradient"
>;

/**
 * El contorno, como el de Konva (`nodeConfig`): por fuera de la letra. Se
 * pinta el doble de grueso y el relleno tapa su mitad interior
 * (`paint-order`). Las esquinas salen en pico (en Konva, redondeadas): solo
 * se nota con contornos gruesos.
 */
const strokeCss = ({ fontSize, stroke }: EffectsStyle): CSSProperties =>
  stroke.isEnabled
    ? {
        WebkitTextStroke: `${fontSize * stroke.width * 2}px ${rgbaToCss(stroke.color)}`,
        paintOrder: "stroke fill",
      }
    : {};

/**
 * La sombra, con el mismo desplazamiento, desenfoque y color que en Konva
 * (el desenfoque de CSS y el del canvas miden lo mismo).
 */
const shadowCss = ({ fontSize, shadow }: EffectsStyle): CSSProperties => {
  if (!shadow.isEnabled) return {};
  const offset = fontSize * shadow.offset;
  return {
    textShadow: `${offset}px ${offset}px ${fontSize * shadow.blur}px ${rgbaToCss(shadow.color)}`,
  };
};

/**
 * Contorno y sombra del textarea mientras se escribe un texto.
 *
 * Con degradado no se ponen: el relleno es el fondo recortado a las letras
 * (`background-clip: text`), y el navegador pinta el contorno y la sombra
 * encima de él, tapando la letra. `drop-shadow` quedaría debajo, pero
 * sombrearía también la caja de fondo (que un texto nuevo trae).
 */
export const textEditorEffects = (style: EffectsStyle): CSSProperties =>
  style.gradient ? {} : { ...strokeCss(style), ...shadowCss(style) };
