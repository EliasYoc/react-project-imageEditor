import { SceneCanvas } from "konva/lib/Canvas";
import type { Shape } from "konva/lib/Shape";
import { createCanvas, get2dContext } from "../../../lib/canvas";
import { layoutAtlas, type AtlasSlot } from "../../engine/webgl/atlas";
import type { Point } from "../../model/types";
import { fillKeepingEmojis } from "../emojiFill";
import { replaceRuns, type SceneFunc } from "../konvaText";
import type { EntranceLayout, InkBounds } from "./entranceLayout";

/*
 * La hoja de un texto que entra: sus líneas y sus piezas (letras o palabras)
 * pintadas una sola vez, cada una en su sitio de un canvas. En cada fotograma
 * solo se copian de ahí. Escribirlas cada vez, con su contorno y su sombra, no
 * iba fluido en un texto largo.
 */

/** Las capas de la hoja, en el orden en que se pintan. */
export type SheetLayer = "shadow" | "soft" | "stroke" | "fill";

/** Los píxeles de la copia desenfocada (`soft`) por cada uno de la hoja. */
export const SOFT_DENSITY = 0.25;

/** Una línea o una pieza ya pintada. */
export interface Sprite {
  /** Su esquina desde donde se escribe, en unidades del nodo. */
  left: number;
  top: number;
  /** Su sitio en la hoja, en píxeles. */
  slot: AtlasSlot;
  width: number;
  height: number;
}

export interface EntranceSheet {
  /** Los píxeles de la hoja por unidad del nodo. */
  scale: number;
  /** Los que tenía el nodo en el lienzo: los mismos, si cabían. */
  nodeScale: number;
  /**
   * Faltan las que el texto no usa. El contorno solo va aparte entre letras,
   * donde el de una no debe tapar el relleno de la de al lado; si no, está ya en
   * la capa del relleno. `soft` son los dos, desenfocados (`SOFT_DENSITY`).
   */
  layers: Partial<Record<SheetLayer, HTMLCanvasElement>>;
  /** Lo que la sombra o el desenfoque se salen de cada dibujo, en píxeles. */
  spread: number;
  /**
   * Lo que la sombra va ya desplazada en su capa: lo que no llega a un píxel.
   * El resto se le pone al copiarla.
   */
  shadowShift: Point;
  /** El dibujo de cada línea y de cada pieza, en el orden del reparto. */
  runs: Sprite[];
  pieces: Sprite[];
}

/** Lo que cambia cómo se pinta la hoja, además de lo que lleva el nodo. */
export interface SheetStyle {
  /** Escribe el texto, sin su espejo ni sus emojis aparte. */
  drawText: SceneFunc;
  hasGradient: boolean;
  hasStroke: boolean;
  hasShadow: boolean;
  /** Lo que se desenfoca `soft` (su sigma), en unidades del nodo; 0: no hace falta. */
  blurSigma: number;
  /** Los píxeles que pueden ocupar todas las capas juntas. */
  maxPixels: number;
  /** Lo más parecida que se pueda al texto quieto, aunque cueste más. */
  isSharp: boolean;
}

/**
 * Con `isSharp`, los píxeles de más de un texto girado: al copiarlo girado se
 * emborronan un poco, y al terminar de entrar se notaría.
 */
const ROTATED_DENSITY = 2;

/** El lado mayor de la hoja: el de una textura en cualquier equipo. */
const MAX_SIDE = 4096;

/** Un píxel para el borde suavizado y otro para el ajuste a píxeles enteros. */
const EXTRA_PIXELS = 2;

/** Hasta dónde se nota la sombra, respecto a su desenfoque. */
const SHADOW_REACH = 1.5;

/** Las copias que se suman para desenfocar, y hasta dónde llegan, en sigmas. */
const SOFT_COPIES = 9;
const SOFT_REACH = 2.4;

const NO_SHIFT: Point = { x: 0, y: 0 };

const fractionOf = (value: number) => value - Math.floor(value);

/** Si el nodo no está girado: derecho, o en espejo. */
export const isUpright = ({ b, c }: DOMMatrix) => b === 0 && c === 0;

/** Los píxeles del lienzo por unidad del nodo. */
export const scaleOf = ({ a, b }: DOMMatrix) => Math.hypot(a, b);

/** Un dibujo de la hoja y lo que se escribe para pintarlo. */
interface Stamp {
  /** La línea en la que Konva lo escribe. */
  run: number;
  text: string;
  x: number;
  baseline: number;
  ink: InkBounds;
}

/**
 * Los dibujos que hacen falta. Una letra que se repite se pinta una vez; con
 * degradado no, porque en cada sitio lleva otros colores.
 */
const stampsOf = ({ runs, pieces }: EntranceLayout, hasGradient: boolean) => {
  const stamps: Stamp[] = [];
  const stampByText = new Map<string, number>();
  const add = (stamp: Stamp) => stamps.push(stamp) - 1;
  const stampOfPiece: number[] = [];
  const stampOfRun = runs.map((line, run) => {
    const lineStamp = add({ ...line, run });
    for (const piece of pieces.slice(line.first, line.end)) {
      const repeated = hasGradient ? undefined : stampByText.get(piece.text);
      // La línea entera es una sola pieza.
      const shared = piece.text === line.text ? lineStamp : repeated;
      const stamp = shared ?? add({ ...piece, run });
      if (shared === undefined) stampByText.set(piece.text, stamp);
      stampOfPiece.push(stamp);
    }
    return lineStamp;
  });
  return { stamps, stampOfRun, stampOfPiece };
};

/** Lo que un dibujo se sale de sus letras, por cada lado. */
interface Margins {
  /** Por el contorno, en unidades del nodo. */
  stroke: number;
  /** Además, por la sombra o el desenfoque, en píxeles. */
  spread: number;
}

const marginsOf = (
  shape: Shape,
  { hasStroke, hasShadow, blurSigma }: SheetStyle,
  scale: number
): Margins => {
  const shadowReach = hasShadow ? shape.shadowBlur() * SHADOW_REACH : 0;
  const reach = Math.max(shadowReach, blurSigma * SOFT_REACH);
  return {
    // El contorno va a los dos lados de su borde: se sale la mitad.
    stroke: hasStroke ? shape.strokeWidth() / 2 : 0,
    spread: reach > 0 || hasShadow ? Math.ceil(reach * scale) + 1 : 0,
  };
};

/**
 * Los píxeles de la hoja por unidad del nodo: `wantedScale`, si sus
 * `layerCount` capas caben en `maxPixels`.
 */
const fitScale = (
  stamps: readonly Stamp[],
  wantedScale: number,
  margins: Margins,
  maxPixels: number,
  layerCount: number
) => {
  let widest = 0;
  let area = 0;
  for (const { ink } of stamps) {
    const extra = 2 * (margins.stroke * wantedScale + margins.spread);
    const width = (ink.right - ink.left) * wantedScale + extra + EXTRA_PIXELS;
    widest = Math.max(widest, width);
    area += width * ((ink.bottom - ink.top) * wantedScale + extra);
  }
  return (
    wantedScale *
    Math.min(1, Math.sqrt(maxPixels / (area * layerCount)), MAX_SIDE / widest)
  );
};

/** El sitio de cada dibujo en la hoja. */
interface Placement {
  scale: number;
  margins: Margins;
  sprites: Sprite[];
  width: number;
  height: number;
}

/** Reparte los dibujos en la hoja; null si no caben. */
const placeStamps = (
  stamps: readonly Stamp[],
  scale: number,
  margins: Margins,
  /** Cómo cae el nodo en el lienzo; null: no se copia píxel a píxel. */
  matrix: DOMMatrix | null
): Placement | null => {
  const { stroke, spread } = margins;
  const sizes = stamps.map(({ ink }) => ({
    width:
      Math.ceil((ink.right - ink.left + 2 * stroke) * scale) + EXTRA_PIXELS,
    height:
      Math.ceil((ink.bottom - ink.top + 2 * stroke) * scale) + EXTRA_PIXELS,
  }));
  const atlas = layoutAtlas(
    sizes.map(({ width, height }) => ({
      x: 0,
      y: 0,
      width: width + 2 * spread,
      height: height + 2 * spread,
    })),
    MAX_SIDE
  );
  if (!atlas) return null;
  const sprites = stamps.map(({ x, baseline, ink }, index): Sprite => {
    const slot = atlas.slots[index] ?? { x: 0, y: 0 };
    const left = ink.left - stroke;
    const top = ink.top - stroke;
    // Empieza en un píxel entero del lienzo: la línea se copia tal cual, y se
    // ve igual que el texto quieto. En espejo, los píxeles van al revés. Si no se
    // copia así, se escribe desde un píxel entero de la hoja: el navegador lleva
    // la línea base al más cercano, y las letras quedarían algo movidas.
    const originX = matrix ? x * scale + matrix.e * Math.sign(matrix.a) : 0;
    const originY = matrix ? baseline * scale + matrix.f : 0;
    const shift = {
      x: fractionOf(originX + left * scale),
      y: fractionOf(originY + top * scale),
    };
    return {
      ...sizes[index],
      left: left - shift.x / scale,
      top: top - shift.y / scale,
      slot: { x: slot.x + spread, y: slot.y + spread },
    };
  });
  return { scale, margins, sprites, width: atlas.width, height: atlas.height };
};

/** Escribe todos los dibujos en una capa: su contorno, su relleno o los dos. */
const paintInk = (
  shape: Shape,
  { drawText, hasGradient }: SheetStyle,
  stamps: readonly Stamp[],
  { scale, sprites, width, height }: Placement,
  parts: readonly ("stroke" | "fill")[]
) => {
  const canvas = new SceneCanvas({ width, height, pixelRatio: 1 });
  const context = canvas.getContext();
  const native = context._context;
  native.scale(scale, scale);
  // Lo pone Konva antes de llamar a un dibujo.
  context.setAttr("lineJoin", shape.lineJoin());

  /** Escribe un dibujo, con el origen del texto en `(originX, originY)`. */
  const write = (
    { text, x, baseline }: Stamp,
    part: "stroke" | "fill",
    originX: number,
    originY: number
  ) => {
    if (part === "stroke") {
      native.miterLimit = 2;
      native.strokeText(text, x - originX, baseline - originY);
    } else if (hasGradient) {
      fillKeepingEmojis(context, text, x - originX, baseline - originY);
    } else {
      native.fillText(text, x - originX, baseline - originY);
    }
  };

  for (const part of parts) {
    let run = 0;
    context.save();
    replaceRuns(context, shape, drawText, part, () => {
      // Konva mueve el origen del texto: el degradado se reparte desde ahí.
      const { e, f } = native.getTransform();
      stamps.forEach((stamp, index) => {
        if (stamp.run !== run) return;
        const { slot, left, top } = sprites[index];
        const moveX = slot.x - (stamp.x + left) * scale;
        const moveY = slot.y - (stamp.baseline + top) * scale;
        native.setTransform(scale, 0, 0, scale, e + moveX, f + moveY);
        write(stamp, part, e / scale, f / scale);
      });
      native.setTransform(scale, 0, 0, scale, e, f);
      run++;
    });
    context.restore();
  }
  return canvas._canvas;
};

/** Suelta los píxeles de un canvas ya: Safari tarda en soltarlo solo. */
const releaseCanvas = (canvas: HTMLCanvasElement) => {
  canvas.width = 0;
  canvas.height = 0;
};

export const releaseSheet = ({ layers }: EntranceSheet) =>
  Object.values(layers).forEach(releaseCanvas);

/** La sombra de lo escrito, desplazada `shift` píxeles. */
const paintShadow = (
  shape: Shape,
  { stroke, fill }: { stroke?: HTMLCanvasElement; fill: HTMLCanvasElement },
  scale: number,
  shift: Point
) => {
  // Es la del contorno y el relleno juntos, como la que pone Konva.
  const ink = stroke ? createCanvas(fill) : fill;
  if (stroke) {
    const ctx = get2dContext(ink);
    ctx.drawImage(stroke, 0, 0);
    ctx.drawImage(fill, 0, 0);
  }
  const canvas = createCanvas(fill);
  const ctx = get2dContext(canvas);
  ctx.shadowColor = shape.shadowColor();
  ctx.shadowBlur = shape.shadowBlur() * scale;
  // Lo que da la sombra queda fuera, a la izquierda: solo cae ella dentro.
  ctx.shadowOffsetX = ink.width + shift.x;
  ctx.shadowOffsetY = shift.y;
  ctx.drawImage(ink, -ink.width, 0);
  if (ink !== fill) releaseCanvas(ink);
  return canvas;
};

/**
 * Lo escrito, desenfocado y en pequeño: copias corridas que se suman, cada una
 * con su peso en una campana de Gauss. `ctx.filter` no funciona en Safari, y
 * `blurCells` es para imágenes sin transparencia.
 */
const paintSoft = (ink: readonly HTMLCanvasElement[], sigma: number) => {
  const small = createCanvas({
    width: Math.ceil(ink[0].width * SOFT_DENSITY),
    height: Math.ceil(ink[0].height * SOFT_DENSITY),
  });
  const ctx = get2dContext(small);
  ctx.scale(SOFT_DENSITY, SOFT_DENSITY);
  for (const layer of ink) ctx.drawImage(layer, 0, 0);

  const copies = Array.from({ length: SOFT_COPIES }, (_, index) => {
    const away = ((2 * index) / (SOFT_COPIES - 1) - 1) * SOFT_REACH;
    return { offset: away * sigma, weight: Math.exp(-(away * away) / 2) };
  });
  const total = copies.reduce((sum, { weight }) => sum + weight, 0);
  const blurAlong = (source: HTMLCanvasElement, isAcross: boolean) => {
    const target = createCanvas(source);
    const targetCtx = get2dContext(target);
    targetCtx.globalCompositeOperation = "lighter";
    for (const { offset, weight } of copies) {
      targetCtx.globalAlpha = weight / total;
      targetCtx.drawImage(source, isAcross ? offset : 0, isAcross ? 0 : offset);
    }
    releaseCanvas(source);
    return target;
  };
  return blurAlong(blurAlong(small, true), false);
};

/**
 * Pinta la hoja de un texto; null si no lleva nada escrito. `matrix` es cómo se
 * ve el nodo en el lienzo: la hoja tiene sus mismos píxeles, salvo que pasen de
 * `maxPixels`. `shadowOffset` es lo que se desplaza ahí la sombra.
 */
export const createEntranceSheet = (
  shape: Shape,
  layout: EntranceLayout,
  style: SheetStyle,
  matrix: DOMMatrix,
  shadowOffset: Point
): EntranceSheet | null => {
  if (layout.pieces.length === 0) return null;
  const { stamps, stampOfRun, stampOfPiece } = stampsOf(
    layout,
    style.hasGradient
  );
  const nodeScale = scaleOf(matrix);
  const density = style.isSharp && !isUpright(matrix) ? ROTATED_DENSITY : 1;
  const isStrokeApart = style.hasStroke && layout.unit === "letter";
  const layerCount = 1 + Number(isStrokeApart) + Number(style.hasShadow);
  const canBeExact = (scale: number) =>
    isUpright(matrix) && scale === nodeScale;
  const place = (scale: number) =>
    placeStamps(
      stamps,
      scale,
      marginsOf(shape, style, scale),
      canBeExact(scale) ? matrix : null
    );

  let scale = fitScale(
    stamps,
    nodeScale * density,
    marginsOf(shape, style, nodeScale * density),
    style.maxPixels,
    layerCount
  );
  let placement = place(scale);
  while (!placement) {
    scale *= 0.8;
    placement = place(scale);
  }

  const paint = (parts: readonly ("stroke" | "fill")[]) =>
    paintInk(shape, style, stamps, placement, parts);
  const ink = isStrokeApart
    ? { stroke: paint(["stroke"]), fill: paint(["fill"]) }
    : { fill: paint(style.hasStroke ? ["stroke", "fill"] : ["fill"]) };
  const shadowShift = canBeExact(scale)
    ? { x: fractionOf(shadowOffset.x), y: fractionOf(shadowOffset.y) }
    : NO_SHIFT;
  const shadow = () =>
    paintShadow(shape, ink, scale, {
      x: shadowShift.x * Math.sign(matrix.a),
      y: shadowShift.y,
    });
  const soft = () =>
    paintSoft(Object.values(ink), style.blurSigma * scale * SOFT_DENSITY);
  return {
    scale,
    nodeScale,
    layers: {
      ...ink,
      ...(style.hasShadow && { shadow: shadow() }),
      ...(style.blurSigma > 0 && { soft: soft() }),
    },
    spread: placement.margins.spread,
    shadowShift,
    runs: stampOfRun.map((stamp) => placement.sprites[stamp]),
    pieces: stampOfPiece.map((stamp) => placement.sprites[stamp]),
  };
};
