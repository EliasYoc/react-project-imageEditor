import type { Context } from "konva/lib/Context";
import type { Layer } from "konva/lib/Layer";
import type { Node } from "konva/lib/Node";
import type { Shape } from "konva/lib/Shape";
import {
  textLineBackgroundCorners,
  traceRoundedOutline,
  type ChangeRows,
} from "../../lib/textLineBackground/drawTextLineBackground";
import { drawBlurredCells, type DrawSharp } from "../engine/blur/blurCells";
import type { PixelRect } from "../engine/webgl/tiles";
import type { BlurBackdrop } from "./blurBackdrop";

const isOverlapping = (a: PixelRect, b: PixelRect) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

/** El nodo de la capa que contiene la caja (el Label de su texto). */
const elementNodeOf = (tag: Shape, layer: Layer) => {
  let node: Node = tag;
  for (
    let parent = node.getParent();
    parent && parent !== layer;
    parent = node.getParent()
  ) {
    node = parent;
  }
  return node;
};

/**
 * Si algún elemento de los que van debajo de la caja se cruza con ella: solo
 * entonces hay que desenfocarlos también. Las cajas con «Fondo líquido» van en
 * una forma sin medidas (ver `gooeySceneFunc`): cuentan siempre.
 */
const hasElementsBelow = (tag: Shape, layer: Layer, box: PixelRect) => {
  const own = elementNodeOf(tag, layer);
  return layer
    .getChildren()
    .slice(0, own.index)
    .some((node) => {
      if (!node.isVisible()) return false;
      const rect = node.getClientRect({ relativeTo: layer });
      return rect.width === 0 || isOverlapping(rect, box);
    });
};

/**
 * Pinta lo que ya hay en `source` (los elementos de debajo), cuyos píxeles
 * salen de los del documento con `toSource`.
 */
const drawElementsFrom =
  (source: HTMLCanvasElement, toSource: DOMMatrix): DrawSharp =>
  (ctx) => {
    const { a, b } = ctx.getTransform();
    const reduction = Math.hypot(toSource.a, toSource.b) / Math.hypot(a, b);
    ctx.save();
    // Con mucho zoom, el lienzo tiene muchos píxeles por cada uno del
    // documento: el suavizado normal se saltaría algunos.
    if (reduction > 2) ctx.imageSmoothingQuality = "medium";
    const { a: ia, b: ib, c, d, e, f } = toSource.inverse();
    ctx.transform(ia, ib, c, d, e, f);
    ctx.drawImage(source, 0, 0);
    ctx.restore();
  };

/**
 * Pinta dentro de la caja de fondo de un texto (su Tag) lo que hay debajo,
 * desenfocado: el fondo y los trazos (`backdrop`) y los elementos que ya están
 * pintados en la capa. El color de la caja va después, encima.
 *
 * Sirve para el lienzo, la miniatura y la exportación: el documento se mide
 * por la capa, y lo pintado se lee del canvas donde se dibuja.
 */
export const drawBlurredBackground = (
  context: Context,
  tag: Shape,
  {
    amount,
    isFlipped,
    backdrop,
    changeRows,
  }: {
    amount: number;
    isFlipped: boolean;
    backdrop: BlurBackdrop;
    changeRows?: ChangeRows;
  }
) => {
  const layer = tag.getLayer();
  const corners = textLineBackgroundCorners(tag, changeRows);
  if (!layer || corners.length === 0) return;

  const native = context._context;
  const tagToPixels = native.getTransform();
  const [a, b, c, d, e, f] = tag.getAbsoluteTransform(layer).getMatrix();
  const documentToPixels = tagToPixels.multiply(
    new DOMMatrix([a, b, c, d, e, f]).inverse()
  );

  const box = tag.getClientRect({ relativeTo: layer });
  const area = hasElementsBelow(tag, layer, box)
    ? backdrop.around(
        box,
        amount,
        drawElementsFrom(native.canvas, documentToPixels)
      )
    : backdrop.whole(amount);
  if (!area) return;

  native.save();
  if (isFlipped) {
    native.translate(tag.width(), 0);
    native.scale(-1, 1);
  }
  context.beginPath();
  traceRoundedOutline(context, corners);
  native.clip();
  native.setTransform(documentToPixels);
  drawBlurredCells(native, area.canvas, area.cells, area.grid);
  native.restore();
};
