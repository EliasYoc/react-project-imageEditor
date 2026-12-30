import { createLucideIcon, type LucideIcon } from "lucide-react";
import type { SegmentedItem } from "../../../components/ui/Segmented";
import type { TextDesign } from "../../../editor/model/types";

/** El color que se elige en la barra: el de las letras o el de la caja. */
export const MAIN_COLOR_LABEL = "Color principal";

/** El botón de la barra que pasa de un diseño al siguiente. */
export const DESIGN_LABEL = "Diseño";

const LETTER =
  "M7.5 17 11 7h2l3.5 10h-2.4l-.7-2.2h-2.8L9.9 17Zm3.7-4.1h1.6L12 10.2Z";
const BOX =
  "M5 2h14a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3Z";

const solid = (d: string) => ({
  d,
  fill: "currentColor",
  fillRule: "evenodd" as const,
  stroke: "none",
  key: "solid",
});

/** Las esquinas de una caja que no está, y la «A» maciza. */
const TextOnlyIcon = createLucideIcon("text-design-only", [
  [
    "path",
    {
      d: "M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2",
      key: "corners",
    },
  ],
  ["path", solid(LETTER)],
]);

/** Lo macizo es lo que lleva el color principal: la caja, con la «A» calada… */
const ColoredBoxIcon = createLucideIcon("text-design-box", [
  ["path", solid(BOX + LETTER)],
]);

/** …o la «A», dentro de una caja que es solo su borde. */
const ColoredTextIcon = createLucideIcon("text-design-letters", [
  [
    "rect",
    { x: "3", y: "3", width: "18", height: "18", rx: "2.5", key: "box" },
  ],
  ["path", solid(LETTER)],
]);

/**
 * Cómo se muestra cada diseño en el botón de la barra. Con `Record` el
 * compilador avisa si se añade uno y falta aquí.
 */
export const TEXT_DESIGN_OPTIONS: Record<
  TextDesign,
  { icon: LucideIcon; label: string }
> = {
  textOnly: { icon: TextOnlyIcon, label: "solo texto" },
  coloredBox: {
    icon: ColoredBoxIcon,
    label: "con caja, el color principal en la caja",
  },
  coloredText: {
    icon: ColoredTextIcon,
    label: "con caja, el color principal en las letras",
  },
};

/**
 * Los diseños con caja, para elegir uno en «Fuente y estilo» → «Caja de fondo».
 * Con los iconos del botón de la barra, para que se relacionen.
 */
export const BOX_DESIGN_ITEMS: readonly SegmentedItem<
  Exclude<TextDesign, "textOnly">
>[] = [
  {
    value: "coloredBox",
    label: "Color principal en la caja",
    icon: TEXT_DESIGN_OPTIONS.coloredBox.icon,
  },
  {
    value: "coloredText",
    label: "Color principal en las letras",
    icon: TEXT_DESIGN_OPTIONS.coloredText.icon,
  },
];

/** Cada clic pasa al siguiente; tras el último vuelve al primero. */
export const TEXT_DESIGN_CYCLE: readonly TextDesign[] = [
  "textOnly",
  "coloredBox",
  "coloredText",
];
