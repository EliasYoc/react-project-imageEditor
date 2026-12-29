import {
  Asterisk,
  Ban,
  Flame,
  Gem,
  Lightbulb,
  LineSquiggle,
  Rainbow,
  ScanText,
  Sparkle,
  Waves,
  createLucideIcon,
  type LucideIcon,
} from "lucide-react";
import type { TextFilterId } from "../../../editor/model/types";

/** El botón de la barra que abre la fila de filtros, y la propia fila. */
export const FILTERS_LABEL = "Filtros";

/** Sin filtro, en la fila. */
export const NO_FILTER = "none";

export type TextFilterChoice = TextFilterId | typeof NO_FILTER;

/** El aviso al pulsar «Filtros» en un navegador sin WebGL. */
export const FILTERS_UNSUPPORTED_MESSAGE =
  "Los filtros de texto no funcionan en este navegador";

/** Una «A» maciza, como la de «Sombra», con un destello. */
export const TextFiltersIcon = createLucideIcon("text-filters", [
  [
    "path",
    {
      d: "M2.5 21 8 6h3l5.5 15h-3.4L12 17.7H7L5.9 21Zm5.3-6h3.9L9.75 9.4Z",
      fill: "currentColor",
      fillRule: "evenodd",
      stroke: "none",
      key: "letter",
    },
  ],
  [
    "path",
    {
      d: "M18.5 2.5c.4 2.3 1 2.9 3.3 3.3-2.3.4-2.9 1-3.3 3.3-.4-2.3-1-2.9-3.3-3.3 2.3-.4 2.9-1 3.3-3.3Z",
      fill: "currentColor",
      strokeWidth: "1",
      key: "sparkle",
    },
  ],
]);

/** Un cuadrado que se deshace en puntos. */
const DissolveIcon = createLucideIcon("dissolve", [
  ["path", { d: "M4 4h6v6H4z", key: "square" }],
  [
    "path",
    {
      d: "M14 4h2M20 4h0M14 9h0M19 9h1M4 14h2M10 14h0M4 19h0M9 19h1M15 14h1M20 15h0M15 20h0",
      key: "dots",
    },
  ],
]);

/** Rayas de luz inclinadas. */
const ShineIcon = createLucideIcon("shine", [
  ["path", { d: "m7 20 6-16M12 20l5-13M3 17l3-8M18 20l3-8", key: "rays" }],
]);

/** Un círculo hecho de cuadros. */
const PixelIcon = createLucideIcon("pixel-circle", [
  [
    "path",
    { d: "M9 3h6v3h3v3h3v6h-3v3h-3v3H9v-3H6v-3H3V9h3V6h3z", key: "outline" },
  ],
]);

/** El nombre y el icono de cada filtro, en el orden de la fila. */
export const TEXT_FILTERS: Record<
  TextFilterChoice,
  { label: string; icon: LucideIcon }
> = {
  [NO_FILTER]: { label: "Sin filtro", icon: Ban },
  glitter: { label: "Purpurina", icon: Asterisk },
  dissolve: { label: "Desintegrar", icon: DissolveIcon },
  sparkles: { label: "Destellos", icon: Sparkle },
  neon: { label: "Neón", icon: Lightbulb },
  shine: { label: "Reflejo", icon: ShineIcon },
  pixel: { label: "Píxel", icon: PixelIcon },
  glitch: { label: "Glitch", icon: ScanText },
  rainbow: { label: "Arcoíris", icon: Rainbow },
  fire: { label: "Fuego", icon: Flame },
  metal: { label: "Metal", icon: Gem },
  waves: { label: "Ondas", icon: Waves },
  scribble: { label: "Garabato", icon: LineSquiggle },
};
