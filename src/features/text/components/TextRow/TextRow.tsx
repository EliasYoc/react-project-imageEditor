import type { ComponentType } from "react";
import type { TextElement } from "../../../../editor/model/types";
import { useToolbarText } from "../../hooks/useToolbarText";
import { useTextRowStore, type TextRowId } from "../../stores/textRowStore";
import FilterRow from "../FilterRow/FilterRow";
import FontRow from "../FontRow/FontRow";

const ROWS: Record<TextRowId, ComponentType<{ text: TextElement }>> = {
  font: FontRow,
  filter: FilterRow,
};

/** La fila abierta encima de la barra del texto: la de fuentes o la de filtros. */
const TextRow = () => {
  const openRow = useTextRowStore((state) => state.openRow);
  const text = useToolbarText();
  if (!openRow || !text) return null;
  const Row = ROWS[openRow];
  return <Row text={text} />;
};

export default TextRow;
