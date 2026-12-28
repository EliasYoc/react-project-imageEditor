import type { Context } from "konva/lib/Context";
import type { Shape } from "konva/lib/Shape";
import type { TextStyle } from "../model/types";

/** El interletrado de un texto, en píxeles del documento. */
export const letterSpacingPx = ({
  fontSize,
  letterSpacing,
}: Pick<TextStyle, "fontSize" | "letterSpacing">) => fontSize * letterSpacing;

/**
 * Cuánto se mueve a la derecha un texto con interletrado. El espacio va
 * detrás de cada letra, también de la última: sin moverlo, la caja tendría
 * más aire a la derecha. Lo mueven igual el dibujo y el editor.
 */
export const letterSpacingShift = (spacing: number) => spacing / 2;

/**
 * Con interletrado, Konva mide sin kerning (el ajuste entre dos letras, como
 * «AV»): el dibujo y el editor también van sin él. Safari aún no deja quitarlo
 * en un canvas: ahí se mide y se pinta con kerning.
 */
export const isKerningOffWhenSpaced = () =>
  "fontKerning" in CanvasRenderingContext2D.prototype;

/** El `letterSpacing()` de un Text de Konva, que se puede tapar. */
interface SpacedText {
  letterSpacing?: () => number;
}

/**
 * El mismo dibujo de un texto, con su interletrado puesto por el navegador.
 *
 * Konva pinta letra por letra: la sombra y el contorno de cada una caen
 * encima de la anterior, y las letras unidas (árabe) se separan. Aquí se le
 * oculta el interletrado para que pinte cada línea entera, y se lo pone el
 * canvas. Safari anterior al 18.4 no sabe hacerlo: ahí pinta Konva a su modo.
 */
export const withLetterSpacing =
  (draw: (context: Context, shape: Shape) => void) =>
  (context: Context, shape: Shape) => {
    const text = shape as Shape & SpacedText;
    const spacing = text.letterSpacing?.() ?? 0;
    context.translate(letterSpacingShift(spacing), 0);
    if (!spacing || !("letterSpacing" in context._context)) {
      draw(context, shape);
      return;
    }
    context.setAttr("letterSpacing", `${spacing}px`);
    context.setAttr("fontKerning", "none");
    text.letterSpacing = () => 0;
    draw(context, shape);
    // Vuelve a ser el de Konva, que está en la clase.
    delete text.letterSpacing;
  };
