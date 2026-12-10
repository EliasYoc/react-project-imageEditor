import type { Context } from "konva/lib/Context";
import type { Layer } from "konva/lib/Layer";
import type { Node } from "konva/lib/Node";
import { Shape } from "konva/lib/Shape";
import { Label } from "konva/lib/shapes/Label";
import {
  textLineBackgroundCorners,
  traceRoundedOutline,
} from "../../lib/textLineBackground/drawTextLineBackground";
import {
  buildGooeyScene,
  type AffineMatrix,
  type GooeyBoxInput,
} from "../engine/gooey/gooeyGeometry";
import { paintGooeyScene } from "../engine/gooey/gooeyWebGl";
import { rgbaToCss } from "../model/color";
import type { TextElement } from "../model/types";

/** Un texto del grupo y su Label de Konva, ya pintado en la misma capa. */
interface GroupMember {
  element: TextElement;
  label: Label;
  /** Su caja, en coordenadas de la forma del grupo (las de la capa). */
  toShape: AffineMatrix;
}

/** La transformación de un nodo respecto a la capa (`getMatrix` de Konva da un array sin tipo fijo). */
const transformInLayer = (node: Node, layer: Layer): AffineMatrix => {
  const [a, b, c, d, e, f] = node.getAbsoluteTransform(layer).getMatrix();
  return [a, b, c, d, e, f];
};

/**
 * Los Labels de los textos del grupo, que están en la misma capa que la
 * forma. Se buscan al dibujar: React o la exportación pueden haberlos
 * creado de nuevo (p. ej. al cargar una fuente). Un texto oculto (el que se
 * está escribiendo) no cuenta.
 */
const findMembers = (
  shape: Shape,
  texts: readonly TextElement[]
): GroupMember[] => {
  const layer = shape.getLayer();
  if (!layer) return [];
  const labels = new Map<string, Label>();
  for (const node of layer.getChildren()) {
    if (node instanceof Label) labels.set(node.id(), node);
  }
  return texts.flatMap((element) => {
    const label = labels.get(element.id);
    if (!label?.isVisible()) return [];
    return [
      {
        element,
        label,
        toShape: transformInLayer(label.getTag(), layer),
      },
    ];
  });
};

/** `outer` después de `inner`, como matrices afines. */
const compose = (outer: DOMMatrix, inner: AffineMatrix): AffineMatrix => {
  const [a, b, c, d, e, f] = inner;
  return [
    outer.a * a + outer.c * b,
    outer.b * a + outer.d * b,
    outer.a * c + outer.c * d,
    outer.b * c + outer.d * d,
    outer.a * e + outer.c * f + outer.e,
    outer.b * e + outer.d * f + outer.f,
  ];
};

const toBoxInput = (
  { element, label, toShape }: GroupMember,
  shapeToPixels: DOMMatrix
): GooeyBoxInput => {
  const tag = label.getTag();
  return {
    corners: textLineBackgroundCorners(tag),
    boxWidth: tag.width(),
    isFlipped: element.isFlipped,
    toPixels: compose(shapeToPixels, toShape),
    fontSize: label.getText().fontSize(),
    color: element.background.color,
  };
};

/**
 * Sin WebGL 2 (o con un grupo que no cabe en el shader), cada caja se pinta
 * por separado, como sin «Fondo líquido».
 */
const drawSeparately = (context: Context, members: readonly GroupMember[]) => {
  for (const { element, label, toShape } of members) {
    const tag = label.getTag();
    const corners = textLineBackgroundCorners(tag);
    if (corners.length === 0) continue;
    context.save();
    context.transform(...toShape);
    if (element.isFlipped) {
      context.translate(tag.width(), 0);
      context.scale(-1, 1);
    }
    context.beginPath();
    traceRoundedOutline(context, corners);
    context.setAttr("fillStyle", rgbaToCss(element.background.color));
    context.fill();
    context.restore();
  }
};

/**
 * El dibujo (`sceneFunc`) de las cajas de un grupo de textos con «Fondo
 * líquido» (ver `gooeyDrawItems`): todas juntas, fundidas donde se acercan.
 * La forma va en la capa justo antes de los Labels de sus textos, que no
 * pintan su caja (`isBackgroundShared`), en la posición (0, 0) y sin
 * transformación propia.
 *
 * Lee los nodos de los textos al dibujar, así que sigue al arrastre, al
 * marco de selección y al pellizco sin esperar al store. Pinta en píxeles del
 * canvas de la capa: nítido a cualquier zoom y al exportar.
 */
export const gooeySceneFunc =
  (texts: readonly TextElement[]) => (context: Context, shape: Shape) => {
    const members = findMembers(shape, texts);
    if (members.length === 0) return;
    const native = context._context;
    const shapeToPixels = native.getTransform();
    const scene = buildGooeyScene(
      members.map((member) => toBoxInput(member, shapeToPixels)),
      native.canvas
    );
    if (scene && paintGooeyScene(native, scene)) return;
    drawSeparately(context, members);
  };

/** La forma de Konva que pinta las cajas de un grupo (para la exportación). */
export const createGooeyShape = (texts: readonly TextElement[]) =>
  new Shape({ listening: false, sceneFunc: gooeySceneFunc(texts) });
