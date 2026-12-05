import { AlignCenter, AlignLeft, AlignRight } from "lucide-react";
import type { TextAlign } from "../../../editor/model/types";

/**
 * Cómo se muestra cada alineación en el botón de la barra: su icono y cómo se
 * llama. Con `Record` el compilador avisa si se añade una alineación y falta
 * aquí.
 */
export const TEXT_ALIGN_OPTIONS: Record<
  TextAlign,
  { icon: typeof AlignLeft; label: string }
> = {
  center: { icon: AlignCenter, label: "centrado" },
  left: { icon: AlignLeft, label: "a la izquierda" },
  right: { icon: AlignRight, label: "a la derecha" },
};

/** Cada clic pasa a la siguiente; tras la última vuelve a la primera. */
export const TEXT_ALIGN_CYCLE: readonly TextAlign[] = [
  "center",
  "left",
  "right",
];
