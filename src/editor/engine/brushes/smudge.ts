import { createCanvas, get2dContext } from "../../../lib/canvas";
import type { Rgba } from "../../model/types";
import type { BrushStroke } from "./brushStroke";
import type { Dab } from "./dabEngine";
import type { DabPreset, SmudgeLook } from "./presets";
import { getTip, tipBucket, tipDrawScale } from "./tips";

/**
 * El mezclador: no pinta con color, arrastra y mezcla lo que ya hay pintado
 * en la capa, como un pincel mojado y limpio.
 *
 * El pincel lleva CARGADO un trozo de imagen (el recuadro de un sello). En
 * cada sello:
 *
 * 1. **Recoge** parte de lo que hay debajo:
 *    cargado = cargado × (1 − pickup) + capa × pickup.
 * 2. **Se difumina** (`softness`): se reduce y se vuelve a ampliar.
 * 3. **Deja** lo cargado con la forma de la punta y la fuerza del sello:
 *    capa = capa × (1 − punta × fuerza) + cargado × punta × fuerza.
 *
 * El primer sello solo carga. Las mezclas son proporciones de colores
 * premultiplicados (como los guarda el canvas): el papel sin pintar es
 * transparente, como agua limpia. Lo que el pincel recoge del papel aclara lo
 * que lleva, y lo que deja allí aclara la pintura: por eso el color arrastrado
 * al papel se va aclarando, sin un paso aparte que lo diluya. (Diluir en cada
 * sello aclaraba a franjas lo que se repasaba varias veces.)
 * Cada mezcla son dos pasos, quitar la parte que se va ("destination-out") y
 * sumar la que llega ("lighter"), como el desenfoque en `paint.ts`.
 *
 * Todo pasa en un recuadro del mismo tamaño en todos los sellos (el del más
 * grande), con origen en píxeles enteros: lo cargado no se reescala ni se
 * remuestrea de un sello al siguiente, solo se mueve. La punta sí va donde
 * cae el sello, con decimales. Cada paso usa un canvas de su tamaño justo y
 * lo dibuja entero: al reducir o ampliar con suavizado un trozo de un canvas
 * más grande, el navegador mezclaría en el borde píxeles de fuera del trozo
 * (transparentes), y lo cargado perdería opacidad sello a sello.
 *
 * El destino no puede estar girado: solo escala y desplazamiento (el lienzo,
 * la exportación y las vistas previas).
 */

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };

/** Escala y desplazamiento del destino (píxeles del destino por unidad del documento). */
interface DeviceTransform {
  a: number;
  d: number;
  e: number;
  f: number;
}

/** Un sello en el destino: el recuadro que mueve y dónde cae su centro. */
export interface SmudgeBox {
  /** Esquina del recuadro, en píxeles enteros del destino. */
  x: number;
  y: number;
  /** Centro del sello, con decimales. */
  centerX: number;
  centerY: number;
}

/**
 * Lado del recuadro que mueve cada sello, en píxeles del destino: el del
 * sello más grande que puede tener el trazo (tamaño × la presión máxima × la
 * variación × lo que se amplía su punta), con un píxel de margen por lado
 * para el borde suavizado. La punta cabe en el círculo del sello, así que
 * girada también cabe. Sale de los ajustes, no de los sellos: el trazo en vivo, que no sabe
 * aún cómo serán los siguientes, usa el mismo que al repintarlo entero.
 */
export const smudgeBoxSide = (
  stroke: Pick<BrushStroke, "size">,
  preset: Pick<DabPreset, "sizePressure" | "jitter" | "tip">,
  scale: number
) =>
  Math.ceil(
    stroke.size *
      preset.sizePressure.max *
      (1 + preset.jitter.size) *
      tipDrawScale(preset.tip) *
      scale
  ) + 2;

/** El recuadro de un sello: centrado en él, con su esquina en píxeles enteros. */
export const smudgeBox = (
  dab: Pick<Dab, "x" | "y">,
  { a, d, e, f }: DeviceTransform,
  side: number
): SmudgeBox => {
  const centerX = a * dab.x + e;
  const centerY = d * dab.y + f;
  return {
    x: Math.round(centerX - side / 2),
    y: Math.round(centerY - side / 2),
    centerX,
    centerY,
  };
};

/**
 * Fuerza de la mezcla en un sello: su opacidad (flujo × presión del lápiz)
 * por la del trazo, que en la biblioteca hace de «fuerza».
 */
export const smudgeStrength = (
  dab: Pick<Dab, "alpha">,
  stroke: Pick<BrushStroke, "opacity">
) => dab.alpha * stroke.opacity;

/**
 * Lados de las copias con las que se difumina lo cargado: cada una, la mitad
 * de la anterior (cada reducción a la mitad promedia 2 × 2 píxeles, sin
 * saltarse ninguno en ningún navegador), hasta un lado de `1 / softness`
 * píxeles. Al volver a ampliar la última, lo cargado queda emborronado unos
 * `softness` × su lado. Sin difuminado (0), ninguna.
 */
export const softeningSides = (side: number, softness: number) => {
  const sides: number[] = [];
  if (softness <= 0) return sides;
  const smallest = Math.max(1, Math.round(1 / softness));
  let size = side;
  while (size > smallest) {
    size = Math.max(smallest, Math.ceil(size / 2));
    sides.push(size);
  }
  return sides;
};

const createSquare = (side: number) =>
  get2dContext(createCanvas({ width: side, height: side }));

/**
 * Los canvas de un mezclador, todos del tamaño justo (ver arriba): lo
 * cargado, lo cargado recortado con la punta y las copias reducidas del
 * difuminado.
 */
const createWorkspace = (side: number, look: SmudgeLook) => ({
  load: createSquare(side),
  patch: createSquare(side),
  softening: softeningSides(side, look.softness).map(createSquare),
});

type Workspace = ReturnType<typeof createWorkspace>;

/**
 * Copia en `into` (a escala 1) la parte de `source` que cae en el recuadro.
 * Lo que queda fuera de `source` no se toca: allí no hay nada que recoger
 * (es transparente).
 */
const drawBoxFrom = (
  into: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  box: SmudgeBox
) => {
  const side = into.canvas.width;
  const left = Math.max(0, box.x);
  const top = Math.max(0, box.y);
  const right = Math.min(source.width, box.x + side);
  const bottom = Math.min(source.height, box.y + side);
  if (right <= left || bottom <= top) return;
  const width = right - left;
  const height = bottom - top;
  into.drawImage(
    source,
    left,
    top,
    width,
    height,
    left - box.x,
    top - box.y,
    width,
    height
  );
};

/** cargado = cargado × (1 − amount) + destino × amount, en el recuadro. */
const pickUp = (
  load: CanvasRenderingContext2D,
  target: HTMLCanvasElement,
  box: SmudgeBox,
  amount: number
) => {
  load.globalAlpha = amount;
  load.globalCompositeOperation = "destination-out";
  load.fillRect(0, 0, load.canvas.width, load.canvas.height);
  load.globalCompositeOperation = "lighter";
  drawBoxFrom(load, target, box);
};

/** Dibuja `source` entero en `into`, ocupándolo todo, en lugar de lo que tenía. */
const redraw = (into: CanvasRenderingContext2D, source: HTMLCanvasElement) => {
  const { width, height } = into.canvas;
  into.globalAlpha = 1;
  into.globalCompositeOperation = "source-over";
  into.clearRect(0, 0, width, height);
  into.drawImage(source, 0, 0, width, height);
};

/**
 * Difumina lo cargado: lo reduce a la mitad una y otra vez y lo vuelve a
 * ampliar por los mismos pasos, con suavizado. Ampliar de golpe la copia más
 * pequeña dejaría pliegues (rombos) en los degradados. Sin `ctx.filter`, que
 * Safari no tiene activado.
 */
const soften = ({ load, softening }: Workspace) => {
  let source = load.canvas;
  for (const copy of softening) {
    redraw(copy, source);
    source = copy.canvas;
  }
  for (const copy of softening.slice(0, -1).reverse()) {
    redraw(copy, source);
    source = copy.canvas;
  }
  redraw(load, source);
};

/**
 * Mezcla en el sitio, sello a sello, lo que hay pintado en un destino. Se
 * crea uno por trazo y conserva lo cargado entre llamadas: el trazo en vivo
 * le pasa los sellos por tandas y el resultado es el mismo que de una vez.
 */
export const createSmudger = (
  stroke: BrushStroke,
  preset: DabPreset,
  look: SmudgeLook
) => {
  if (preset.tip.shape !== "round" && preset.tip.shape !== "blot") {
    throw new Error("El mezclador solo usa puntas redondas o manchas");
  }
  const tip = preset.tip;
  const drawScale = tipDrawScale(tip);
  /** Se crea con el primer sello: su tamaño depende de la escala del destino. */
  let workspace: Workspace | null = null;
  let isLoaded = false;

  /**
   * Deja lo cargado en el destino con la forma de la punta (en el sitio exacto
   * del sello y con su giro) y la fuerza `strength`.
   */
  const deposit = (
    target: CanvasRenderingContext2D,
    { load, patch }: Workspace,
    box: SmudgeBox,
    dab: Dab,
    { a, d }: DeviceTransform,
    strength: number
  ) => {
    const side = load.canvas.width;
    const width = dab.size * a * drawScale;
    const height = dab.size * d * drawScale;
    const tipImage = getTip(tip, WHITE, tipBucket(Math.max(width, height)));
    const cos = Math.cos(dab.angle);
    const sin = Math.sin(dab.angle);
    /** La punta, girada, con su centro en (x, y) de `into`. */
    const drawTip = (into: CanvasRenderingContext2D, x: number, y: number) => {
      into.setTransform(cos, sin, -sin, cos, x, y);
      into.drawImage(tipImage, -width / 2, -height / 2, width, height);
      into.setTransform(1, 0, 0, 1, 0, 0);
    };
    // Lo cargado, recortado con la punta.
    patch.globalCompositeOperation = "source-over";
    patch.clearRect(0, 0, side, side);
    drawTip(patch, box.centerX - box.x, box.centerY - box.y);
    patch.globalCompositeOperation = "source-in";
    patch.drawImage(load.canvas, 0, 0);

    target.globalAlpha = strength;
    target.globalCompositeOperation = "destination-out";
    drawTip(target, box.centerX, box.centerY);
    target.globalCompositeOperation = "lighter";
    target.drawImage(patch.canvas, box.x, box.y);
  };

  return {
    /** Mezcla los sellos `dabs` (en orden) en el sitio, sobre `target`. */
    apply(target: CanvasRenderingContext2D, dabs: readonly Dab[]) {
      if (!dabs.length) return;
      const transform = target.getTransform();
      workspace ??= createWorkspace(
        smudgeBoxSide(
          stroke,
          preset,
          Math.max(Math.abs(transform.a), Math.abs(transform.d))
        ),
        look
      );
      const side = workspace.load.canvas.width;
      target.save();
      target.setTransform(1, 0, 0, 1, 0, 0);
      for (const dab of dabs) {
        const box = smudgeBox(dab, transform, side);
        if (!isLoaded) {
          // Donde se posa el pincel: solo carga lo que hay debajo.
          pickUp(workspace.load, target.canvas, box, 1);
          isLoaded = true;
          continue;
        }
        pickUp(workspace.load, target.canvas, box, look.pickup);
        if (workspace.softening.length) soften(workspace);
        const strength = smudgeStrength(dab, stroke);
        if (strength > 0) {
          deposit(target, workspace, box, dab, transform, strength);
        }
      }
      target.restore();
    },
  };
};

export type Smudger = ReturnType<typeof createSmudger>;
