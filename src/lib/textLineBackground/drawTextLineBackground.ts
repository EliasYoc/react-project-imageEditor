import type { Context } from "konva/lib/Context";
import type { Shape } from "konva/lib/Shape";
import { Label, Tag } from "konva/lib/shapes/Label";
import type { Text } from "konva/lib/shapes/Text";
import {
  lineBackgroundRows,
  rowsOutline,
  type LineAlign,
  type LineRow,
  type OutlineCorner,
  type TextLinesLayout,
} from "./lineBackgroundOutline";

/**
 * Ancho mínimo de lo escrito en una línea, respecto al tamaño de letra: algo
 * más que un espacio. Una línea vacía (dos Intro seguidos) no corta la figura.
 */
const MIN_LINE_WIDTH_RATIO = 0.5;

/**
 * Escalón mínimo entre dos líneas, respecto al tamaño de letra, aunque las
 * esquinas sean rectas: uno menor parece un error de dibujo y se iguala.
 */
const MIN_STEP_RATIO = 0.15;

const LINE_ALIGNS: readonly string[] = [
  "left",
  "center",
  "right",
] satisfies LineAlign[];

const isLineAlign = (align: string): align is LineAlign =>
  LINE_ALIGNS.includes(align);

/** El Text del mismo Label que la caja: el fondo sigue sus líneas. */
const labelTextOf = (tag: Shape): Text => {
  const label = tag.getParent();
  if (!(label instanceof Label)) {
    throw new Error("El fondo por líneas va en un Tag dentro de un Label.");
  }
  return label.getText();
};

/** Cómo repartió Konva el texto en líneas, y dónde las pone. */
const linesLayoutOf = (text: Text): TextLinesLayout => {
  const align = text.align();
  if (!isLineAlign(align)) {
    throw new Error(`El fondo por líneas no admite la alineación «${align}».`);
  }
  return {
    lineWidths: text.textArr.map((line) => line.width),
    boxWidth: text.width(),
    boxHeight: text.height(),
    padding: text.padding(),
    lineHeight: text.lineHeight() * text.fontSize(),
    align,
  };
};

/** Un solo radio para todas las esquinas: con varios, el menor. */
const cornerRadiusOf = (tag: Shape) => {
  if (!(tag instanceof Tag)) {
    throw new Error("El fondo por líneas se dibuja en un Tag.");
  }
  const radius = tag.cornerRadius();
  return typeof radius === "number" ? radius : Math.min(...radius);
};

/**
 * Recorre el contorno redondeando cada esquina. `arcTo` redondea igual una
 * esquina hacia fuera que una hacia dentro (donde se juntan dos líneas).
 * Empieza en medio de un lado, que no tiene curva.
 */
export const traceRoundedOutline = (
  context: Context,
  corners: readonly OutlineCorner[]
) => {
  const first = corners[0];
  const last = corners[corners.length - 1];
  context.moveTo((last.x + first.x) / 2, (last.y + first.y) / 2);
  corners.forEach((corner, index) => {
    const next = corners[(index + 1) % corners.length];
    context.arcTo(corner.x, corner.y, next.x, next.y, corner.radius);
  });
  context.closePath();
};

/**
 * Cambia el fondo de cada línea antes de unirlos en una figura, p. ej. para que
 * vaya apareciendo. Deben seguir pegados, de arriba abajo.
 */
export type ChangeRows = (
  rows: readonly LineRow[],
  text: Text
) => readonly LineRow[];

/**
 * Las esquinas del fondo por líneas del Tag de un Label, en coordenadas del
 * Tag y sin espejo (vacío si no hay nada que dibujar). Las calcula aunque el
 * Tag no tenga relleno: así las puede pintar otro (el fondo líquido).
 */
export const textLineBackgroundCorners = (
  tag: Shape,
  changeRows?: ChangeRows
): OutlineCorner[] => {
  const text = labelTextOf(tag);
  const fontSize = text.fontSize();
  const cornerRadius = cornerRadiusOf(tag);
  const rows = lineBackgroundRows(linesLayoutOf(text), {
    cornerRadius,
    minLineWidth: fontSize * MIN_LINE_WIDTH_RATIO,
    minStep: fontSize * MIN_STEP_RATIO,
  });
  return rowsOutline(changeRows ? changeRows(rows, text) : rows, cornerRadius);
};

/**
 * Dibujo (`sceneFunc`) del Tag de un Label de Konva: en lugar de una caja
 * para todo el texto, un fondo por cada línea, del ancho de esa línea, unidos
 * en una sola figura (ver `lineBackgroundOutline`). Al ser una sola figura,
 * con un color semitransparente no se oscurece donde se juntan las líneas.
 *
 * Usa el relleno y `cornerRadius` del Tag, y las líneas, el margen
 * (`padding`), el interlineado y la alineación del Text del mismo Label.
 * Se calcula al dibujar: sigue al texto aunque cambie su ancho o su fuente.
 * Con `changeRows`, se dibuja lo que diga de cada línea.
 *
 * ```tsx
 * <Label>
 *   <Tag fill="white" cornerRadius={8} sceneFunc={drawTextLineBackground} />
 *   <Text text={"Hola\nmundo"} padding={10} align="center" />
 * </Label>
 * ```
 */
export const drawTextLineBackground = (
  context: Context,
  tag: Shape,
  changeRows?: ChangeRows
) => {
  if (!tag.hasFill()) return;
  const corners = textLineBackgroundCorners(tag, changeRows);
  if (corners.length === 0) return;
  context.beginPath();
  traceRoundedOutline(context, corners);
  context.fillStrokeShape(tag);
};
