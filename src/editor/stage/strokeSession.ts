import type { Image as KonvaImageNode } from "konva/lib/shapes/Image";
import type { RefObject } from "react";
import { get2dContext } from "../../lib/canvas";
import { isOnlyInHighlightLayer, strokeLayers } from "../engine/brushes/layers";
import {
  createLiveRenderer,
  strokeBlend,
  strokeEffect,
  type LiveRenderer,
} from "../engine/brushes/paint";
import { simulatesPressure } from "../engine/brushes/presets";
import {
  createPressureSimulator,
  type PressureSimulator,
} from "../engine/brushes/simulatedPressure";
import { ropeLength, stabilizePoints } from "../engine/brushes/stabilizer";
import { toStrokePoint, type PointerSample } from "../engine/pointer";
import { createStroke } from "../model/factories";
import type { StrokeEntry, StrokePoint } from "../model/types";
import { editorStore } from "../store/editorStore";
import type { LiveEraser } from "./backgroundBlur";
import { viewStore } from "./viewStore";

interface ActiveStroke {
  stroke: StrokeEntry;
  /** Puntos ya estabilizados (los que se guardan). */
  points: StrokePoint[];
  /** Ancla del estabilizador y último punto real del puntero. */
  anchor: StrokePoint | null;
  lastRaw: StrokePoint | null;
  /** Longitud de la cuerda del estabilizador, en píxeles del documento. */
  rope: number;
  renderer: LiveRenderer;
  /** Presión de cada punto si el pincel la simula (dedo o ratón); si no, null. */
  simulatePressure: PressureSimulator | null;
  startedAt: number;
}

/**
 * Nodos de Konva que muestran `liveCanvas`, uno en cada capa de trazos. Van
 * en refs porque la capa del resaltador se monta más tarde, al elegirlo: se
 * leen al empezar cada trazo.
 */
export interface LiveNodes {
  paint: RefObject<KonvaImageNode | null>;
  highlight: RefObject<KonvaImageNode | null>;
}

/** Lo que el trazo en curso necesita del lienzo para el desenfoque. */
export interface LiveBlur {
  /** Copia desenfocada de lo que se ve ahora (`blurLayers`). */
  snapshot: () => HTMLCanvasElement | null;
  /** Borrador en curso sobre el desenfoque del fondo (null al terminar). */
  setLiveEraser: (eraser: LiveEraser | null) => void;
}

interface StrokeSessionOptions {
  /** Canvas (tamaño del documento) donde se ve el trazo mientras se dibuja. */
  liveCanvas: HTMLCanvasElement;
  liveNodes: LiveNodes;
  /**
   * Nodo de Konva que muestra la capa de pintura. El mezclador la copia en
   * `liveCanvas` al empezar y la oculta mientras dura el trazo: mezcla sobre
   * la copia, y al soltar la capa hace la misma mezcla.
   */
  paintRasterNode: RefObject<KonvaImageNode | null>;
  /** Pide a Konva que vuelva a pintar las capas de trazos en el próximo frame. */
  requestDraw: () => void;
  liveBlur?: LiveBlur;
}

type Rect = Pick<DOMRect, "left" | "top">;

/**
 * El trazo que se está dibujando: lo estabiliza, lo muestra en el canvas del
 * trazo en curso y, al terminar, lo guarda en el store (el raster se
 * actualiza solo).
 *
 * El canvas del trazo en curso es el "búfer" del trazo: la opacidad y el modo
 * de fusión del pincel se los aplica el nodo de Konva al mostrarlo, igual que
 * `paintStroke` al pintarlo en el raster. Se muestra en la capa (o capas) en
 * la que se guardará el trazo: el resaltador en la suya, un borrador en las
 * dos (borra en ambas mientras se arrastra) y el resto en la de pintura.
 *
 * El desenfoque es distinto: mientras se arrastra se muestra, en la capa de
 * pintura, una copia ya desenfocada de todo lo que se ve (barato); al soltar,
 * cada capa se desenfoca de verdad (`paintStroke`). Las dos cosas se ven
 * prácticamente igual.
 *
 * El mezclador también: no pinta un trazo encima, cambia lo que hay. Mezcla
 * sobre una copia de la capa de pintura, en el canvas del trazo, con la capa
 * oculta; al soltar, la capa hace la misma mezcla y vuelve a verse.
 *
 * Vive en variables locales, no en estado de React: dibujar no provoca
 * ningún render.
 */
export const createStrokeSession = ({
  liveCanvas,
  liveNodes,
  paintRasterNode,
  requestDraw,
  liveBlur,
}: StrokeSessionOptions) => {
  const ctx = get2dContext(liveCanvas);
  let active: ActiveStroke | null = null;

  const clearLive = () =>
    ctx.clearRect(0, 0, liveCanvas.width, liveCanvas.height);

  /** El mezclador: la copia de la capa de pintura pasa a verse en su lugar. */
  const swapPaintForCopy = () => {
    const node = paintRasterNode.current;
    const paint = node?.image();
    if (!node || !paint) return;
    ctx.drawImage(paint, 0, 0);
    node.visible(false);
  };

  const showPaint = () => paintRasterNode.current?.visible(true);

  const addPoints = (raw: StrokePoint[]) => {
    if (!active || !raw.length) return;
    active.lastRaw = raw[raw.length - 1];
    const { points, anchor } = stabilizePoints(active.anchor, raw, active.rope);
    active.anchor = anchor;
    if (!points.length) return;
    active.points.push(...points);
    active.renderer.update(active.points, points);
    requestDraw();
  };

  const extend = (samples: readonly PointerSample[], rect: Rect) => {
    const { view } = viewStore.getState();
    const simulatePressure = active?.simulatePressure;
    addPoints(
      samples.map((sample) => {
        const point = toStrokePoint(sample, rect, view);
        // Antes del estabilizador: cuenta la velocidad real del puntero.
        return simulatePressure
          ? {
              ...point,
              pressure: simulatePressure(point, sample.timeStamp, view.scale),
            }
          : point;
      })
    );
  };

  return {
    /** Milisegundos desde que empezó el trazo (Infinity si no hay ninguno). */
    age: () => (active ? performance.now() - active.startedAt : Infinity),

    start(sample: PointerSample, rect: Rect) {
      const { brush } = editorStore.getState();
      const settings = brush.settings[brush.presetId];
      // Solo el lápiz mide la presión de verdad (el ratón y el dedo no).
      const isPen = sample.pointerType === "pen";
      const simulatePressure =
        !isPen && simulatesPressure(brush.presetId)
          ? createPressureSimulator()
          : null;
      const stroke = createStroke({
        brush: brush.presetId,
        settings,
        color: brush.color,
        hasPressure: isPen || simulatePressure !== null,
        shape: brush.shape,
      });
      const layers = strokeLayers(stroke);
      const effect = strokeEffect(stroke);
      const isBlur = effect === "blur";
      const isSmudge = effect === "smudge";
      // La capa del resaltador se oculta mientras está vacía.
      if (isOnlyInHighlightLayer(stroke)) {
        liveNodes.highlight.current?.getLayer()?.visible(true);
      }
      const isInLayer = {
        paint: layers.isInPaintLayer,
        highlight: layers.isInHighlightLayer,
      };
      for (const layer of ["paint", "highlight"] as const) {
        const node = liveNodes[layer].current;
        // El desenfoque en curso es una imagen de todo lo que se ve: va una
        // sola vez, encima (en la capa de pintura).
        node?.visible(isBlur ? layer === "paint" : isInLayer[layer]);
        // El mezclador aplica su fuerza (la opacidad) en cada sello: lo que
        // hay en el canvas ya es el resultado.
        node?.opacity(isSmudge ? 1 : stroke.opacity);
        node?.globalCompositeOperation(strokeBlend(stroke));
      }
      clearLive();
      if (isSmudge) swapPaintForCopy();
      // Un borrador también quita el desenfoque del fondo mientras se arrastra.
      if (layers.isInBlurLayer && !isBlur) {
        liveBlur?.setLiveEraser({
          canvas: liveCanvas,
          opacity: stroke.opacity,
        });
      }
      active = {
        stroke,
        points: [],
        anchor: null,
        lastRaw: null,
        rope: ropeLength(settings.stabilizer, viewStore.getState().view.scale),
        renderer: createLiveRenderer(ctx, stroke, {
          blurred: isBlur ? liveBlur?.snapshot() : null,
        }),
        simulatePressure,
        startedAt: performance.now(),
      };
      extend([sample], rect);
    },

    extend,

    finish() {
      if (!active) return;
      const { stroke, points, anchor, lastRaw } = active;
      active = null;
      // Antes de guardar el trazo: al guardarlo, la máscara ya lo incluye.
      liveBlur?.setLiveEraser(null);
      // El estabilizador va por detrás del puntero: el trazo termina donde se
      // soltó, no donde se quedó la cuerda.
      const isBehind =
        lastRaw && anchor && (lastRaw.x !== anchor.x || lastRaw.y !== anchor.y);
      const finalPoints = isBehind ? [...points, lastRaw] : points;
      if (finalPoints.length) {
        editorStore.getState().addStroke({ ...stroke, points: finalPoints });
      }
      // La capa ya se puso al día al guardar el trazo (`PaintRaster.sync`).
      clearLive();
      showPaint();
      requestDraw();
    },

    /** Descarta el trazo (p. ej. era el inicio de un gesto con dos dedos). */
    cancel() {
      if (!active) return;
      active = null;
      clearLive();
      showPaint();
      liveBlur?.setLiveEraser(null);
      requestDraw();
    },
  };
};

export type StrokeSession = ReturnType<typeof createStrokeSession>;
