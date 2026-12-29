import { createLucideIcon } from "lucide-react";

/** El botón de la barra y la sección de «Fuente y estilo». */
export const BLUR_TOGGLE_LABEL = "Fondo desenfocado";

/** Por qué no se puede activar en un texto sin caja de fondo. */
export const BLUR_NEEDS_BOX_MESSAGE =
  "El texto debe tener una caja de fondo para activar «Fondo desenfocado»";

/** Por qué no se puede activar en un texto con «Fondo líquido». */
export const BLUR_NOT_WITH_GOOEY_MESSAGE =
  "Quita «Fondo líquido» para activar «Fondo desenfocado»";

/** El aviso al activarlo con un color opaco: la caja tapa el desenfoque. */
export const BLUR_HIDDEN_MESSAGE =
  "«Fondo desenfocado» activado: baja la opacidad del color de la caja para que se note";

/** Los puntos del icono: [x, y, radio]. Se encogen hacia una esquina. */
const DOTS = [
  [8, 8, 1.7],
  [12.4, 8, 1.4],
  [16.4, 8, 1],
  [8, 12.4, 1.4],
  [12.4, 12.4, 1.1],
  [16.4, 12.4, 0.8],
  [8, 16.4, 1],
  [12.4, 16.4, 0.8],
  [16.4, 16.4, 0.55],
] as const;

/**
 * Una caja con puntos que se desvanecen (lucide no tiene uno así, y su gota es
 * la del pincel «Desenfoque»).
 */
export const BoxBlurIcon = createLucideIcon("box-blur", [
  ["rect", { width: "18", height: "18", x: "3", y: "3", rx: "4", key: "box" }],
  ...DOTS.map(([cx, cy, r]): ["circle", Record<string, string>] => [
    "circle",
    {
      cx: String(cx),
      cy: String(cy),
      r: String(r),
      fill: "currentColor",
      stroke: "none",
      key: `${cx}-${cy}`,
    },
  ]),
]);
