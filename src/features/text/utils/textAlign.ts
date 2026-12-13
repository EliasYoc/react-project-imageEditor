import type { TextAlign } from "../../../editor/model/types";
import { TEXT_ALIGN_CYCLE } from "../constants/textAlign";

/** La alineación que sigue a `align` al pulsar el botón de la barra. */
export const nextTextAlign = (align: TextAlign): TextAlign => {
  const index = TEXT_ALIGN_CYCLE.indexOf(align);
  return TEXT_ALIGN_CYCLE[(index + 1) % TEXT_ALIGN_CYCLE.length];
};
