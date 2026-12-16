import { createLucideIcon } from "lucide-react";

/** Interruptor del contorno, en «Fuente y estilo» y en la barra. */
export const STROKE_TOGGLE_LABEL = "Contorno";

/**
 * Contorno: una «A» hueca, solo su borde (lucide no tiene una). Con el mismo
 * trazo que el resto de iconos.
 */
export const TextStrokeIcon = createLucideIcon("text-stroke", [
  [
    "path",
    {
      d: "M4 21 10 3h4l6 18h-4l-1.3-4H9.3L8 21Z",
      key: "letter",
    },
  ],
  ["path", { d: "M9.8 13.5h4.4L12 7Z", key: "hole" }],
]);
