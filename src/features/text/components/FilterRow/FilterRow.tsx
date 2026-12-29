import { useEffect } from "react";
import { prepareTextFilters } from "../../../../editor/engine/textFilters/textFilterWebGl";
import type { TextElement, TextFilterId } from "../../../../editor/model/types";
import { keepFilterMoving } from "../../../../editor/stage/textEditor/filterMotionStore";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  FILTERS_LABEL,
  NO_FILTER,
  TEXT_FILTERS,
  type TextFilterChoice,
} from "../../constants/textFilters";
import WheelRow, { type WheelRowItem } from "../WheelRow/WheelRow";
import styles from "./FilterRow.module.css";

const CHOICES = Object.keys(TEXT_FILTERS) as TextFilterChoice[];
const FILTERS = CHOICES.filter((id): id is TextFilterId => id !== NO_FILTER);

const ITEMS: readonly WheelRowItem<TextFilterChoice>[] = CHOICES.map((id) => {
  const { label, icon: Icon } = TEXT_FILTERS[id];
  // «Sin filtro» es solo un icono: el nombre lo dice `label`.
  const isIconOnly = id === NO_FILTER;
  return {
    id,
    label: isIconOnly ? label : undefined,
    content: (
      <span className={styles.content}>
        <Icon size="1.125rem" aria-hidden />
        {!isIconOnly && label}
      </span>
    ),
  };
});

/** La fila de filtros del texto. La abre «Filtros». */
const FilterRow = ({ text }: { text: TextElement }) => {
  const editElement = useEditorStore((state) => state.editElement);

  // Mientras se elige, el filtro se mueve también con el texto en el editor.
  useEffect(() => keepFilterMoving(), []);
  useEffect(() => prepareTextFilters(FILTERS), []);

  return (
    <WheelRow
      label={FILTERS_LABEL}
      items={ITEMS}
      chosenId={text.filter ?? NO_FILTER}
      textId={text.id}
      onPick={(choice) =>
        // Un gesto pasa por varios filtros, pero es un solo paso del historial.
        editElement(
          text.id,
          { filter: choice === NO_FILTER ? null : choice },
          `filter-row:${text.id}`
        )
      }
    />
  );
};

export default FilterRow;
