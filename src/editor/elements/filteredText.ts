import { SceneCanvas } from "konva/lib/Canvas";
import type { Context } from "konva/lib/Context";
import type { Layer } from "konva/lib/Layer";
import type { Node } from "konva/lib/Node";
import { Shape } from "konva/lib/Shape";
import {
  TEXT_FILTER_TRAITS,
  textFilterFrame,
  textFilterFrameSeconds,
} from "../engine/textFilters/textFilterTraits";
import {
  areTextTexturesUsable,
  createTextTextures,
  isTextFilterUsable,
  maxTextFilterSide,
  paintTextFilters,
  releaseTextTextures,
  type TextFilterJob,
  type TextTextures,
  type UnitRgba,
} from "../engine/textFilters/textFilterWebGl";
import type { AtlasSlot } from "../engine/webgl/atlas";
import type {
  Rgba,
  TextElement,
  TextFilterId,
  TextStyle,
} from "../model/types";
import {
  isAutomaticBlackOrWhite,
  paintedStrokeColor,
  paintedTextColor,
} from "./boxTextColor";
import { filteredTextReach } from "./textBleed";

/*
 * Un texto con filtro. Sus letras se pintan una sola vez, con su dibujo de
 * siempre, y se guardan en la GPU; en cada fotograma, un shader pinta desde ahí
 * el filtro. Los textos con filtro de una capa se pintan juntos, cuando se
 * dibuja el primero, y cada nodo copia el suyo: pasar algo de WebGL al lienzo
 * cuesta más que pintarlo.
 *
 * Mientras el texto entra con su animación, sus letras cambian en cada
 * fotograma: se vuelven a pintar y a guardar, y el filtro sigue a cada una.
 */

/** Cuándo y con cuánto detalle se pinta un filtro. */
export interface TextFilterView {
  /**
   * El segundo de la animación en cada repintado. null, o sin la función: el
   * filtro está quieto en su mejor momento (`stillSeconds`).
   */
  seconds?: () => number | null;
  /** Los píxeles que puede ocupar un texto; si pasa, se pinta menor y se estira. */
  maxPixels: number;
}

/**
 * Píxeles de un texto en el lienzo, como mucho: unas dos terceras partes de la
 * pantalla de un iPhone. Con mucho zoom, un texto con filtro se ve algo borroso.
 */
export const CANVAS_FILTER_PIXELS = 2_000_000;

/**
 * Mientras entra con su animación: sus letras se pintan y se desenfocan en cada
 * fotograma, y con más un móvil no llega a tiempo.
 */
export const ENTERING_FILTER_PIXELS = 1_000_000;

/** Al exportar solo se pinta una vez por fotograma, y tiene que salir nítido. */
export const EXPORT_FILTER_PIXELS = 8_000_000;

/** Mientras el texto cambia de tamaño se estira el que hay; pasado esto, se pinta otro. */
const MAX_STRETCH = 1.5;
/** Cuánto esperar (ms) sin cambios de tamaño para volver a pintarlo nítido. */
const SETTLE_MS = 120;

type SceneFunc = (context: Context, shape: Shape) => void;

/** Lo que cambia mientras las letras entran con su animación. */
export interface LettersEntrance {
  /** Por qué segundo va, en cada repintado. */
  seconds: () => number;
  /** Lo que se salen del texto las que llegan, en píxeles del documento. */
  reach: number;
  /** Al exportar: con todo el detalle, aunque cada fotograma cueste más. */
  isSharp: boolean;
}

/** Las letras que cambia un filtro, y cómo. */
interface FilteredLetters {
  /** El margen del texto alrededor de sus letras. */
  padding: number;
  /** Las pinta sin filtro ni sombra. */
  drawLetters: SceneFunc;
  /** null: están quietas. */
  entrance: LettersEntrance | null;
  view: TextFilterView;
}

/** Lo que lleva el nodo de un texto con filtro para pintarse. */
interface TextFilterPaint
  extends TextFilterView, Pick<FilteredLetters, "drawLetters" | "entrance"> {
  filter: TextFilterId;
  fontSize: number;
  /** Lo que se pinta fuera de la caja del texto, por cada lado. */
  margin: number;
  /** Lo que no depende del tamaño ni del momento. */
  look: Omit<TextFilterJob, "textures" | "seconds" | "size" | "extra">;
  shadowBlur: number | null;
}

/** El atributo del nodo con su `TextFilterPaint`. */
const FILTER_ATTR = "textFilter";

const filterPaintOf = (node: Node) =>
  node.getAttr(FILTER_ATTR) as TextFilterPaint | undefined;

const toUnit = ({ r, g, b, a }: Rgba): UnitRgba => [
  r / 255,
  g / 255,
  b / 255,
  a,
];

/** Con menos diferencia (de 0 a 1), el contorno se confunde con las letras. */
const MIN_STROKE_CONTRAST = 0.1;

/** El color del contorno para el shader; null si no lo hay o no se distingue. */
const visibleStrokeColor = (style: TextStyle, textColor: UnitRgba) => {
  if (!style.stroke.isEnabled) return null;
  const color = toUnit(paintedStrokeColor(style));
  const [r, g, b] = color.map((channel, index) => channel - textColor[index]);
  return Math.hypot(r, g, b) > MIN_STROKE_CONTRAST ? color : null;
};

/** El alfa de lo más opaco que se pinta: el relleno o el contorno. */
const maxAlphaOf = (style: TextStyle) =>
  Math.max(
    ...(style.gradient
      ? style.gradient.stops.map(({ color }) => color.a)
      : [paintedTextColor(style).a]),
    style.stroke.isEnabled ? paintedStrokeColor(style).a : 0
  );

/** Un número fijo para cada texto: el mismo en el lienzo y al exportar. */
const seedOf = (id: string) =>
  [...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 97;

/**
 * Los atributos de Konva que cambian en un texto con filtro. La sombra no la
 * pone Konva: la pinta el shader, que la mueve con las letras.
 */
export const filteredTextConfig = (
  element: Pick<TextElement, "id"> & TextStyle,
  filter: TextFilterId,
  { padding, drawLetters, entrance, view }: FilteredLetters
) => {
  const { fontSize, shadow, gradient } = element;
  const textColor = toUnit(paintedTextColor(element));
  const margin = Math.max(0, filteredTextReach(element, filter) - padding);
  const paint: TextFilterPaint = {
    ...view,
    filter,
    drawLetters,
    entrance,
    fontSize,
    margin,
    shadowBlur: shadow.isEnabled ? shadow.blur : null,
    look: {
      filter,
      lines: [(margin + padding) / fontSize, element.lineHeight],
      textColor,
      strokeColor: visibleStrokeColor(element, textColor),
      isAutoColor: isAutomaticBlackOrWhite(element),
      isGradient: gradient !== null,
      maxAlpha: maxAlphaOf(element),
      seed: seedOf(element.id),
      shadow: shadow.isEnabled
        ? { color: toUnit(shadow.color), offset: shadow.offset }
        : null,
    },
  };
  return {
    [FILTER_ATTR]: paint,
    shadowEnabled: false,
    sceneFunc: drawFilteredText,
  };
};

/** De qué salen las letras pintadas: si algo cambia, hay que pintarlas otra vez. */
interface LettersSource {
  paint: TextFilterPaint;
  /** Las líneas que midió Konva: otras si cambia el texto o su ancho. */
  lines: unknown;
  width: number;
  height: number;
}

/** Las letras de un nodo, en la GPU. */
interface Letters extends LettersSource {
  /** Por qué segundo de su entrada van; null: quietas. */
  moment: number | null;
  textures: TextTextures;
  /** El margen de más para las que llegan de fuera, en unidades del texto. */
  extra: number;
  /** Los píxeles del lienzo por unidad del texto con que se pintaron. */
  scale: number;
  /** La escala del último repintado: si la de ahora es otra, está cambiando. */
  shownScale: number;
  /** Los píxeles que tienen por unidad: `scale`, o menos si no cabían. */
  pixelRatio: number;
}

/** Un texto ya pintado con su filtro en el canvas de WebGL. */
interface PaintedText extends LettersSource {
  letters: Letters;
  scale: number;
  frame: number;
  job: TextFilterJob;
}

/** Los textos de una capa que se pintaron juntos. */
interface PaintedLayer {
  layer: Layer;
  texts: Map<Shape, PaintedText>;
  /**
   * Los que aún no se copiaron en la capa. Valen aunque ya toque otro
   * fotograma: en un equipo lento, el tiempo avanza mientras se dibuja la
   * capa, y cada texto volvería a pintarlos todos.
   */
  pending: Set<Shape>;
  /** null: no caben juntos, y cada uno se pinta al copiarlo. */
  painted: { canvas: HTMLCanvasElement; slots: Map<Shape, AtlasSlot> } | null;
}

const lettersByNode = new Map<Shape, Letters>();
let lastPainted: PaintedLayer | null = null;

const sourceOf = (shape: Shape, paint: TextFilterPaint): LettersSource => ({
  paint,
  lines: (shape as Shape & { textArr?: unknown }).textArr,
  width: shape.width(),
  height: shape.height(),
});

const isSameSource = (one: LettersSource, other: LettersSource) =>
  one.paint === other.paint &&
  one.lines === other.lines &&
  one.width === other.width &&
  one.height === other.height;

/** Los píxeles del lienzo que ocupa una unidad del texto. */
const scaleInLayer = (shape: Shape, layer: Layer) =>
  shape.getAbsoluteScale().y * layer.getCanvas().getPixelRatio();

const momentNow = ({ entrance }: TextFilterPaint) =>
  entrance ? entrance.seconds() : null;

/** El canvas donde se pintan las letras antes de pasarlas a la GPU. */
let scratch: SceneCanvas | null = null;

/** `previous`: las del mismo texto, que se cambian por estas. */
const paintLetters = (
  shape: Shape,
  source: LettersSource,
  scale: number,
  previous: Letters | null
): Letters | null => {
  const { paint } = source;
  const { entrance } = paint;
  // En píxeles enteros: al terminar, las letras no se mueven ni medio píxel.
  const extra = entrance ? Math.ceil(entrance.reach * scale) / scale : 0;
  const margin = paint.margin + extra;
  const width = source.width + 2 * margin;
  const height = source.height + 2 * margin;
  const maxSide = maxTextFilterSide();
  const pixelRatio = Math.min(
    scale,
    Math.sqrt(paint.maxPixels / (width * height)),
    maxSide / width,
    maxSide / height
  );
  scratch ??= new SceneCanvas({ width: 0, height: 0, pixelRatio: 1 });
  scratch.setSizeIfChanged(
    Math.min(maxSide, Math.max(1, Math.ceil(width * pixelRatio))),
    Math.min(maxSide, Math.max(1, Math.ceil(height * pixelRatio)))
  );
  const context = scratch.getContext();
  context.clear();
  context.save();
  context.scale(pixelRatio, pixelRatio);
  context.translate(margin, margin);
  // Lo pone Konva antes de llamar a un dibujo.
  context.setAttr("lineJoin", shape.lineJoin());
  paint.drawLetters(context, shape);
  context.restore();
  const textures = createTextTextures(
    scratch._canvas,
    paint.fontSize * pixelRatio,
    paint.shadowBlur,
    {
      isMoving: entrance !== null && !entrance.isSharp,
      previous: previous?.textures,
    }
  );
  // Ya está en la GPU: no hace falta guardar sus píxeles también aquí, salvo
  // que haya que pintarlas otra vez en el siguiente fotograma.
  if (!entrance) scratch.setSize(0, 0);
  return (
    textures && {
      ...source,
      moment: momentNow(paint),
      textures,
      extra,
      scale,
      shownScale: scale,
      pixelRatio,
    }
  );
};

const forgetLetters = (shape: Shape, letters: Letters) => {
  releaseTextTextures(letters.textures);
  lettersByNode.delete(shape);
};

/**
 * Suelta lo que se guarda de los textos que ya no se pintan con filtro: se les
 * quitó, se eliminaron o eran de una escena que se cerró (el editor, una
 * exportación).
 */
export const releaseUnusedTexts = () => {
  for (const [shape, letters] of lettersByNode) {
    if (!shape.getLayer() || !filterPaintOf(shape)) {
      forgetLetters(shape, letters);
    }
  }
  const areLettersEntering = [...lettersByNode.values()].some(
    ({ paint }) => paint.entrance
  );
  if (!areLettersEntering) scratch?.setSizeIfChanged(0, 0);
};

const settleTimers = new WeakMap<Layer, ReturnType<typeof setTimeout>>();

/** Vuelve a dibujar la capa cuando sus textos dejen de cambiar de tamaño. */
const repaintWhenSettled = (layer: Layer) => {
  clearTimeout(settleTimers.get(layer));
  settleTimers.set(
    layer,
    setTimeout(() => layer.batchDraw(), SETTLE_MS)
  );
};

const isTooStretched = (from: number, to: number) =>
  Math.max(to / from, from / to) > MAX_STRETCH;

/**
 * Las letras del nodo: las guardadas si valen. Mientras el texto cambia de
 * tamaño (al pellizcarlo, con las asas o con el zoom), se estiran, y se pintan
 * nítidas al parar.
 */
const lettersFor = (
  shape: Shape,
  source: LettersSource,
  scale: number,
  layer: Layer
): Letters | null => {
  const stored = lettersByNode.get(shape);
  if (
    stored &&
    isSameSource(stored, source) &&
    stored.moment === momentNow(source.paint) &&
    areTextTexturesUsable(stored.textures)
  ) {
    if (stored.scale === scale) return stored;
    const isChanging = stored.shownScale !== scale;
    if (isChanging && !isTooStretched(stored.scale, scale)) {
      stored.shownScale = scale;
      repaintWhenSettled(layer);
      return stored;
    }
  }
  const letters = paintLetters(shape, source, scale, stored ?? null);
  if (letters) lettersByNode.set(shape, letters);
  else lettersByNode.delete(shape);
  return letters;
};

const frameNow = ({ filter, seconds }: TextFilterPaint) =>
  textFilterFrame(
    filter,
    seconds?.() ?? TEXT_FILTER_TRAITS[filter].stillSeconds
  );

/** El texto pintado sigue siendo el de su nodo, aunque ya toque otro fotograma. */
const isSameText = (
  text: PaintedText,
  shape: Shape,
  paint: TextFilterPaint,
  layer: Layer
) =>
  isSameSource(text, sourceOf(shape, paint)) &&
  text.scale === scaleInLayer(shape, layer) &&
  areTextTexturesUsable(text.letters.textures);

const prepareText = (shape: Shape, layer: Layer): PaintedText | null => {
  const paint = filterPaintOf(shape);
  if (!paint || !isTextFilterUsable(paint.filter)) return null;
  const source = sourceOf(shape, paint);
  const scale = scaleInLayer(shape, layer);
  const letters = lettersFor(shape, source, scale, layer);
  if (!letters) return null;
  const { textures, pixelRatio } = letters;
  const pixelsPerEm = pixelRatio * paint.fontSize;
  const extra = letters.extra / paint.fontSize;
  const frame = frameNow(paint);
  return {
    ...source,
    letters,
    scale,
    frame,
    job: {
      ...paint.look,
      size: [
        textures.width / pixelsPerEm - 2 * extra,
        textures.height / pixelsPerEm - 2 * extra,
      ],
      extra,
      textures,
      seconds: textFilterFrameSeconds(paint.filter, frame),
    },
  };
};

/** Los mismos textos en el mismo fotograma: solo cambió el tamaño con que se copian. */
const isSamePainting = (
  one: ReadonlyMap<Shape, PaintedText>,
  other: ReadonlyMap<Shape, PaintedText>
) =>
  one.size === other.size &&
  [...one].every(([shape, text]) => {
    const match = other.get(shape);
    return match?.letters === text.letters && match.frame === text.frame;
  });

/**
 * Pinta juntos todos los textos con filtro que se ven en la capa. Para una
 * miniatura (`isLayerCanvas` es false), los que están entrando salen enteros:
 * después, la capa tiene que pintarlos otra vez.
 */
const paintLayer = (layer: Layer, isLayerCanvas: boolean): PaintedLayer => {
  releaseUnusedTexts();
  const nodes = layer.find<Shape>(
    (node: Node) =>
      node instanceof Shape &&
      filterPaintOf(node) !== undefined &&
      node.isVisible()
  );
  const texts = new Map<Shape, PaintedText>();
  for (const shape of nodes) {
    const text = prepareText(shape, layer);
    if (text) texts.set(shape, text);
  }
  const pending = new Set(isLayerCanvas ? texts.keys() : []);
  const isSameLayer = lastPainted?.layer === layer;
  if (
    isSameLayer &&
    lastPainted?.painted &&
    isSamePainting(texts, lastPainted.texts)
  ) {
    return { layer, texts, pending, painted: lastPainted.painted };
  }
  const shapes = [...texts.keys()];
  const result = paintTextFilters(
    [...texts.values()].map(({ job }) => job),
    !isSameLayer
  );
  return {
    layer,
    texts,
    pending,
    painted: result && {
      canvas: result.canvas,
      slots: new Map(
        shapes.map((shape, index) => [shape, result.slots[index]])
      ),
    },
  };
};

/** Un texto pintado y de dónde se copia. */
interface PaintedSource {
  text: PaintedText;
  canvas: HTMLCanvasElement;
  slot: AtlasSlot;
}

/** Copia un texto pintado en el lienzo, o en otro canvas (la miniatura). */
const copyText = (
  native: CanvasRenderingContext2D,
  { text: { letters, paint, scale }, canvas, slot }: PaintedSource,
  isLayerCanvas: boolean
) => {
  const { textures, pixelRatio, extra } = letters;
  const { width, height } = textures;
  const margin = paint.margin + extra;
  const { b, c, e, f } = native.getTransform();
  native.save();
  if (isLayerCanvas && b === 0 && c === 0 && pixelRatio === scale) {
    // Derecho y a su tamaño: en píxeles enteros, sin suavizar otra vez.
    const offset = margin * scale;
    native.setTransform(1, 0, 0, 1, 0, 0);
    native.drawImage(
      canvas,
      slot.x,
      slot.y,
      width,
      height,
      Math.round(e - offset),
      Math.round(f - offset),
      width,
      height
    );
  } else {
    native.drawImage(
      canvas,
      slot.x,
      slot.y,
      width,
      height,
      -margin,
      -margin,
      width / pixelRatio,
      height / pixelRatio
    );
  }
  native.restore();
};

/** Lo pintado de la capa donde está el texto; si hace falta, lo pinta. */
const paintedLayerOf = (
  shape: Shape,
  paint: TextFilterPaint,
  layer: Layer,
  isLayerCanvas: boolean
) => {
  if (lastPainted?.layer === layer) {
    const text = lastPainted.texts.get(shape);
    // En la miniatura vale el fotograma del filtro que haya.
    const isCurrentFrame =
      lastPainted.pending.has(shape) ||
      (text?.letters.moment === momentNow(paint) &&
        (!isLayerCanvas || text.frame === frameNow(paint)));
    if (text && isCurrentFrame && isSameText(text, shape, paint, layer)) {
      return lastPainted;
    }
  }
  lastPainted = paintLayer(layer, isLayerCanvas);
  return lastPainted;
};

/** De dónde se copia el texto; null si no se puede pintar (se perdió WebGL). */
const paintedSourceOf = (
  shape: Shape,
  { texts, painted }: PaintedLayer
): PaintedSource | null => {
  const text = texts.get(shape);
  if (!text) return null;
  const slot = painted?.slots.get(shape);
  if (painted && slot) return { text, canvas: painted.canvas, slot };
  const alone = paintTextFilters([text.job], false);
  return alone && { text, canvas: alone.canvas, slot: alone.slots[0] };
};

/**
 * El dibujo (`sceneFunc`) de un texto con filtro. Sirve para el lienzo, su
 * miniatura (que dibuja la misma capa en otro canvas: copia lo ya pintado), el
 * editor y la exportación. Si no se puede pintar el filtro, el texto sale sin él.
 */
const drawFilteredText: SceneFunc = (context, shape) => {
  const paint = filterPaintOf(shape);
  if (!paint) return;
  // Letras transparentes y sin contorno: no hay nada que pintar.
  if (paint.look.maxAlpha === 0) return;
  const layer = shape.getLayer();
  if (!layer) return;
  const native = context._context;
  const isLayerCanvas = native.canvas === layer.getNativeCanvasElement();
  const current = paintedLayerOf(shape, paint, layer, isLayerCanvas);
  const source = paintedSourceOf(shape, current);
  if (!source) {
    paint.drawLetters(context, shape);
    return;
  }
  if (isLayerCanvas) current.pending.delete(shape);
  copyText(native, source, isLayerCanvas);
};
