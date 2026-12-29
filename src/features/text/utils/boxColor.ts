import type { ColorPickerProps } from "../../../components/ui/ColorPicker";
import { paintedBoxColor } from "../../../editor/elements/boxTextColor";
import { COLOR_PRESETS } from "../../../editor/engine/fill/presets";
import type { Rgba, TextBackground } from "../../../editor/model/types";
import {
  MAX_BLURRED_BOX_ALPHA,
  MIN_BOX_ALPHA,
} from "../constants/textBackground";

/**
 * El selector de «Color de la caja», igual en la barra y en «Fuente y estilo».
 * Con «Fondo desenfocado», la opacidad no llega a taparlo, y un color rápido
 * no la cambia (son opacos).
 */
export const boxColorPickerProps = (
  background: TextBackground
): Omit<ColorPickerProps, "onChange" | "hasAlpha"> => ({
  color: paintedBoxColor(background),
  minAlpha: MIN_BOX_ALPHA,
  maxAlpha: background.isBlurred ? MAX_BLURRED_BOX_ALPHA : 1,
  swatches: COLOR_PRESETS,
  swatchesKeepAlpha: background.isBlurred,
});

/**
 * La caja con el color elegido en ese selector. Con «Fondo desenfocado», su
 * opacidad va aparte de la del color (`paintedBoxColor`).
 */
export const withPaintedBoxColor = (
  background: TextBackground,
  color: Rgba
): TextBackground =>
  background.isBlurred
    ? {
        ...background,
        color: { ...color, a: background.color.a },
        blurredOpacity: color.a,
      }
    : { ...background, color };
