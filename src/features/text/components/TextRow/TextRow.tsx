import type { ComponentType } from "react";
import type { TextElement } from "../../../../editor/model/types";
import { useToolbarText } from "../../hooks/useToolbarText";
import { useTextRowStore, type TextRowId } from "../../stores/textRowStore";
import AnimationRow from "../AnimationRow/AnimationRow";
import FilterRow from "../FilterRow/FilterRow";
import FontRow from "../FontRow/FontRow";
import MainColorRow from "../MainColorRow/MainColorRow";

const ROWS: Record<TextRowId, ComponentType<{ text: TextElement }>> = {
  font: FontRow,
  filter: FilterRow,
  animation: AnimationRow,
  mainColor: MainColorRow,
};

/** La fila abierta encima de la barra del texto: fuentes, filtros, animaciones o colores. */
const TextRow = () => {
  const openRow = useTextRowStore((state) => state.openRow);
  const text = useToolbarText();
  if (!openRow || !text) return null;
  const Row = ROWS[openRow];
  return <Row text={text} />;
};

export default TextRow;
