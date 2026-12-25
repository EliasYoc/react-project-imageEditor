import {
  Brush,
  Droplet,
  Eraser,
  Feather,
  Highlighter,
  PenLine,
  PenTool,
  Pencil,
  Shapes,
  SprayCan,
  Zap,
  createLucideIcon,
  type LucideIcon,
  type LucideIconNode,
} from "lucide-react";
import type { BrushPresetId } from "../../../editor/model/types";

/** Tiza: una barra en diagonal con polvo (lucide no tiene una). */
const Chalk = createLucideIcon("chalk", [
  [
    "path",
    {
      d: "M4.5 16.5 15 6a2.12 2.12 0 0 1 3 3L7.5 19.5a2.12 2.12 0 0 1-3-3Z",
      key: "stick",
    },
  ],
  ["path", { d: "m12 9 3 3", key: "band" }],
  ["path", { d: "M17 17h.01", key: "dust1" }],
  ["path", { d: "M20 14h.01", key: "dust2" }],
  ["path", { d: "M20 20h.01", key: "dust3" }],
]);

/** Borrador suave: el borrador de lucide con un rastro que se difumina. */
const SoftEraser = createLucideIcon("soft-eraser", [
  [
    "path",
    {
      d: "M21 21H8a2 2 0 0 1-1.42-.587l-3.994-3.999a2 2 0 0 1 0-2.828l10-10a2 2 0 0 1 2.829 0l5.999 6a2 2 0 0 1 0 2.828L12.834 21",
      key: "body",
    },
  ],
  ["path", { d: "m5.082 11.09 8.828 8.828", key: "band" }],
  ["path", { d: "M2 21h.01", key: "trail1" }],
  ["path", { d: "M5 21h.01", key: "trail2" }],
]);

/** Grafito: el lápiz de lucide con un trazo de grano (puntos sueltos). */
const Graphite = createLucideIcon("graphite", [
  [
    "path",
    {
      d: "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z",
      key: "body",
    },
  ],
  ["path", { d: "m15 5 4 4", key: "band" }],
  ["path", { d: "M13 21h.01", key: "grain1" }],
  ["path", { d: "M17 21h.01", key: "grain2" }],
  ["path", { d: "M21 21h.01", key: "grain3" }],
]);

/**
 * El pincel redondo de lucide (el del Aerógrafo): los iconos de las
 * acuarelas lo llevan con algo al lado.
 */
const ROUND_BRUSH: LucideIconNode[] = [
  ["path", { d: "m11 10 3 3", key: "band" }],
  [
    "path",
    {
      d: "M6.5 21A3.5 3.5 0 1 0 3 17.5a2.62 2.62 0 0 1-.708 1.792A1 1 0 0 0 3 21z",
      key: "tip",
    },
  ],
  [
    "path",
    {
      d: "M9.969 17.031 21.378 5.624a1 1 0 0 0-3.002-3.002L6.967 14.031",
      key: "handle",
    },
  ],
];

/** Acuarela: el pincel redondo con una gota al lado. */
const Watercolor = createLucideIcon("watercolor", [
  ...ROUND_BRUSH,
  [
    "path",
    {
      d: "M18 14c-.6 1.2-2 2.3-2 3.8a2 2 0 0 0 4 0c0-1.5-1.4-2.6-2-3.8z",
      key: "drop",
    },
  ],
]);

/**
 * Acuarela húmeda: el pincel redondo con una línea ondulada al lado, en vez
 * de la gota (es el pincel de acuarela para líneas).
 */
const WetWatercolor = createLucideIcon("wet-watercolor", [
  ...ROUND_BRUSH,
  ["path", { d: "M13 20c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0", key: "line" }],
]);

/**
 * Mezclar con agua: el pincel redondo con dos gotas pequeñas (la de la
 * Acuarela, a tres cuartos), porque mezcla con agua en vez de pintar.
 */
const WetBlender = createLucideIcon("wet-blender", [
  ...ROUND_BRUSH,
  [
    "path",
    {
      d: "M15.5 16c-.45.9-1.5 1.725-1.5 2.85a1.5 1.5 0 0 0 3 0c0-1.125-1.05-1.95-1.5-2.85z",
      key: "drop-low",
    },
  ],
  [
    "path",
    {
      d: "M20 12c-.45.9-1.5 1.725-1.5 2.85a1.5 1.5 0 0 0 3 0c0-1.125-1.05-1.95-1.5-2.85z",
      key: "drop-high",
    },
  ],
]);

/** Icono de cada preset (lucide, con el mismo trazo que el resto). */
export const BRUSH_ICONS: Record<BrushPresetId, LucideIcon> = {
  pen: PenTool,
  marker: PenLine,
  pencil: Pencil,
  chalk: Chalk,
  airbrush: Brush,
  spray: SprayCan,
  highlighter: Highlighter,
  calligraphy: Feather,
  neon: Zap,
  shapes: Shapes,
  blur: Droplet,
  graphite: Graphite,
  watercolor: Watercolor,
  wetWatercolor: WetWatercolor,
  wetBlender: WetBlender,
  eraserHard: Eraser,
  eraserSoft: SoftEraser,
};
