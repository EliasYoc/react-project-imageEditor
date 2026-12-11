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
  type GooeyScene,
} from "../engine/gooey/gooeyGeometry";
import { paintGooeyScene } from "../engine/gooey/gooeyWebGl";
import { rgbaToCss } from "../model/color";
import type { TextElement } from "../model/types";
import { isNodeInGesture } from "./nodeGesture";

/**
 * Resolución de la figura mientras un gesto mueve un texto del grupo
 * (arrastrarlo, el marco de selección o pellizcarlo): la figura cambia en
 * cada fotograma y hay que calcularla otra vez, y en un móvil lento no da
 * tiempo. La mitad de ancho y de alto son 4 veces menos píxeles, con el
 * borde algo menos nítido; al soltar, se calcula nítida otra vez.
 *
 * Debe ser 1/n, con n entero: `paintGooeyScene` estira cada píxel de la
 * figura en un cuadrado entero de píxeles del canvas.
 */
const MOVING_RESOLUTION = 0.5;

/** Un texto del grupo y su Label de Konva, en la misma capa. */
interface GroupMember {
  element: TextElement;
  label: Label;
  /** Su caja, en coordenadas de las formas del grupo (las de la capa). */
  toShape: AffineMatrix;
}

/** La transformación de un nodo respecto a la capa (`getMatrix` de Konva da un array sin tipo fijo). */
const transformInLayer = (node: Node, layer: Layer): AffineMatrix => {
  const [a, b, c, d, e, f] = node.getAbsoluteTransform(layer).getMatrix();
  return [a, b, c, d, e, f];
};

/**
 * Los Labels de los textos del grupo, que están en la misma capa que las
 * formas. Se buscan al dibujar: React o la exportación pueden haberlos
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

/** La escena de un grupo y de qué salió: así no se calcula otra vez para cada texto. */
interface GroupScene {
  key: unknown[];
  members: GroupMember[];
  scene: GooeyScene | null;
  /** El id del texto de cada caja de `scene`, en orden. */
  boxIds: string[];
}

/**
 * La última escena de cada grupo. Los textos de un grupo se pintan uno tras
 * otro en el mismo dibujo de la capa: el primero la calcula y los demás la
 * usan. Un grupo nuevo (al cambiar un texto en el store) no comparte nada.
 */
const lastScenes = new WeakMap<readonly TextElement[], GroupScene>();

/**
 * Todo lo que cambia la escena y no está en el store: su resolución, el
 * canvas y la vista, y de cada texto visible, dónde está su caja, su tamaño
 * y sus líneas (que cambian con el ancho, al arrastrar las asas, o al cargar
 * su fuente).
 */
const sceneKey = (
  native: CanvasRenderingContext2D,
  members: readonly GroupMember[],
  resolution: number
): unknown[] => {
  const { a, b, c, d, e, f } = native.getTransform();
  const { canvas } = native;
  return [
    resolution,
    canvas,
    canvas.width,
    canvas.height,
    a,
    b,
    c,
    d,
    e,
    f,
    ...members.flatMap(({ label, toShape }) => {
      const tag = label.getTag();
      return [
        label,
        ...toShape,
        tag.width(),
        tag.height(),
        label.getText().textArr,
      ];
    }),
  ];
};

const isSameKey = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);

/**
 * Menos resolución si un gesto mueve uno de los textos (ver
 * `MOVING_RESOLUTION`). Al exportar nunca: los nodos de la exportación no
 * son los del lienzo, que son los que mueven los gestos.
 */
const resolutionOf = (members: readonly GroupMember[]) =>
  members.some(({ label }) => isNodeInGesture(label)) ? MOVING_RESOLUTION : 1;

/** La escena del grupo en este dibujo: la última si nada ha cambiado. */
const groupSceneOf = (
  shape: Shape,
  group: readonly TextElement[],
  native: CanvasRenderingContext2D
): GroupScene => {
  const members = findMembers(shape, group);
  const resolution = resolutionOf(members);
  const key = sceneKey(native, members, resolution);
  const last = lastScenes.get(group);
  if (last && isSameKey(last.key, key)) return last;

  const shapeToPixels = native.getTransform();
  // Un texto sin contorno (sin líneas) no tiene caja que fundir.
  const boxes = members
    .map((member) => ({ member, input: toBoxInput(member, shapeToPixels) }))
    .filter(({ input }) => input.corners.length > 0);
  const groupScene: GroupScene = {
    key,
    members,
    scene: buildGooeyScene(
      boxes.map(({ input }) => input),
      native.canvas,
      resolution
    ),
    boxIds: boxes.map(({ member }) => member.element.id),
  };
  lastScenes.set(group, groupScene);
  return groupScene;
};

/**
 * Sin WebGL 2 (o con un grupo que no cabe en el shader), la caja se pinta
 * como sin «Fondo líquido».
 */
const drawOwnBox = (
  context: Context,
  { element, label, toShape }: GroupMember
) => {
  const tag = label.getTag();
  const corners = textLineBackgroundCorners(tag);
  if (corners.length === 0) return;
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
};

/**
 * El dibujo (`sceneFunc`) de la caja de `text`, un texto de un grupo con
 * «Fondo líquido» (ver `gooeyDrawItems`): su parte de la figura que forman
 * todas las cajas del grupo, fundidas donde se acercan. Es su caja y la mitad
 * de cada puente: los píxeles cuya caja más cercana es la suya.
 *
 * La forma va en la capa justo antes del Label de su texto, que no pinta su
 * caja (`isBackgroundShared`), en la posición (0, 0) y sin transformación
 * propia. Así cada caja queda a la altura de su texto en el orden de capas:
 * lo que hay entre dos textos del grupo queda encima de la caja de abajo y
 * debajo de la de arriba.
 *
 * Lee los nodos de los textos al dibujar, así que sigue al arrastre, al
 * marco de selección y al pellizco sin esperar al store. Pinta en píxeles del
 * canvas de la capa: nítido a cualquier zoom y al exportar.
 */
export const gooeySceneFunc =
  (group: readonly TextElement[], text: TextElement) =>
  (context: Context, shape: Shape) => {
    const native = context._context;
    const { members, scene, boxIds } = groupSceneOf(shape, group, native);
    // Oculto (se está escribiendo): el editor pinta su caja.
    const own = members.find((member) => member.element.id === text.id);
    if (!own) return;
    const box = boxIds.indexOf(text.id);
    if (box < 0) return;
    if (scene && paintGooeyScene(native, scene, box)) return;
    drawOwnBox(context, own);
  };

/** La forma de Konva que pinta la caja de un texto de un grupo (para la exportación). */
export const createGooeyShape = (
  group: readonly TextElement[],
  text: TextElement
) => new Shape({ listening: false, sceneFunc: gooeySceneFunc(group, text) });
