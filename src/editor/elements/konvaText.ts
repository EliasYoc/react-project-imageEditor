import type { Context } from "konva/lib/Context";
import type { Shape } from "konva/lib/Shape";

/** Un dibujo de Konva (`sceneFunc`). */
export type SceneFunc = (context: Context, shape: Shape) => void;

/** Lo que usa por dentro el `Text` de Konva para pintar cada línea. */
export interface TextPainter {
  _sceneFunc(context: Context): void;
  /** Escribe `_partialText` con el relleno ya puesto. */
  _fillFunc?: (context: Context) => void;
  /** Repasa el borde de `_partialText` con el contorno ya puesto. */
  _strokeFunc?: (context: Context) => void;
  _partialText: string;
  _partialTextX: number;
  _partialTextY: number;
}

/** Lo que Konva escribe de una vez, y dónde. */
export interface TextRun {
  text: string;
  x: number;
  y: number;
}

const doNothing = () => {};

/**
 * Llama a `onRun` cada vez que Konva iba a escribir algo del texto, en vez de
 * escribirlo: cada línea o, en un Safari sin `letterSpacing` en el canvas,
 * cada letra de un texto con interletrado (ver `withLetterSpacing`). El
 * contexto está listo para escribir: con la fuente, el interletrado, el sitio
 * del texto y el relleno o el contorno (`part`) puestos.
 */
export const replaceRuns = (
  context: Context,
  shape: Shape,
  drawText: SceneFunc,
  part: "fill" | "stroke",
  onRun: (run: TextRun) => void
) => {
  const text = shape as unknown as TextPainter;
  const write = () =>
    onRun({
      text: text._partialText,
      x: text._partialTextX,
      y: text._partialTextY,
    });
  text._fillFunc = part === "fill" ? write : doNothing;
  text._strokeFunc = part === "stroke" ? write : doNothing;
  drawText(context, shape);
  // Vuelven a ser las de Konva, que están en la clase.
  delete text._fillFunc;
  delete text._strokeFunc;
};
