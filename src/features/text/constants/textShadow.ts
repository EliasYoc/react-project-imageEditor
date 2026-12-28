import { createLucideIcon } from "lucide-react";

/** Interruptor de la sombra, en «Fuente y estilo» y en la barra. */
export const SHADOW_TOGGLE_LABEL = "Sombra";

/** Una «A» maciza, con su hueco. */
const LETTER = {
  d: "M2.5 18 8 3h3.5L17 18h-3.4l-1.1-3.3H7L5.9 18Zm5.3-6h3.9L9.75 6.4Z",
  fill: "currentColor",
  fillRule: "evenodd",
  stroke: "none",
} as const;

/**
 * Sombra: una «A» maciza con su sombra (lucide no tiene una). Maciza para no
 * confundirla con la hueca de «Contorno», que va a su lado.
 */
export const TextShadowIcon = createLucideIcon("text-shadow", [
  [
    "path",
    {
      ...LETTER,
      opacity: "0.4",
      transform: "translate(4.5 3.5)",
      key: "shadow",
    },
  ],
  ["path", { ...LETTER, key: "letter" }],
]);
