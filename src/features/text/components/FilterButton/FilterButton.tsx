import { IconButton } from "../../../../components/ui/Button";
import { toast } from "../../../../components/ui/Toast";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { canPaintTextFilters } from "../../../../editor/engine/textFilters/textFilterWebGl";
import type { TextStyle } from "../../../../editor/model/types";
import {
  FILTERS_LABEL,
  FILTERS_UNSUPPORTED_MESSAGE,
  NO_FILTER,
  TEXT_FILTERS,
  TextFiltersIcon,
} from "../../constants/textFilters";
import { useTextRowStore } from "../../stores/textRowStore";
import styles from "./FilterButton.module.css";

/**
 * «Filtros»: abre y cierra la fila de filtros (`FilterRow`), encima de la
 * barra. Sin WebGL no hay filtros: un aviso lo dice al pulsarlo.
 */
const FilterButton = ({ filter }: Pick<TextStyle, "filter">) => {
  const isRowOpen = useTextRowStore((state) => state.openRow === "filter");
  const toggleRow = useTextRowStore((state) => state.toggle);
  const { label } = TEXT_FILTERS[filter ?? NO_FILTER];

  const openOrClose = () => {
    if (canPaintTextFilters()) toggleRow("filter");
    else toast.error(FILTERS_UNSUPPORTED_MESSAGE);
  };

  return (
    <ToolbarButton>
      <IconButton
        icon={TextFiltersIcon}
        title={FILTERS_LABEL}
        aria-label={`${FILTERS_LABEL}: ${label}`}
        aria-expanded={isRowOpen}
        className={styles.button}
        onClick={openOrClose}
      />
    </ToolbarButton>
  );
};

export default FilterButton;
