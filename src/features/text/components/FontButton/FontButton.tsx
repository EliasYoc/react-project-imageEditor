import { Button } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { Tooltip } from "../../../../components/ui/Tooltip";
import { getFont } from "../../../../editor/elements/fonts";
import type { TextStyle } from "../../../../editor/model/types";
import { useMediaQuery } from "../../../../hooks/useMediaQuery";
import { classNames } from "../../../../lib/classNames";
import { FONT_LABEL, NARROW_TOOLBAR_QUERY } from "../../constants/textToolbar";
import { useFontRowStore } from "../../stores/fontRowStore";
import styles from "./FontButton.module.css";

/**
 * «Fuente»: abre y cierra la fila de fuentes (`FontRow`), encima de la barra.
 * Muestra el nombre de la fuente, escrito en ella, y «Aa» en pantallas
 * estrechas.
 */
const FontButton = ({ fontId }: Pick<TextStyle, "fontId">) => {
  const isNarrow = useMediaQuery(NARROW_TOOLBAR_QUERY);
  const isRowOpen = useFontRowStore((state) => state.isOpen);
  const toggleRow = useFontRowStore((state) => state.toggle);
  const font = getFont(fontId);
  return (
    <Tooltip label={FONT_LABEL}>
      <ToolbarButton>
        <Button
          size="sm"
          className={classNames(
            styles.button,
            isNarrow ? styles.short : styles.name
          )}
          style={{ fontFamily: font.family }}
          aria-expanded={isRowOpen}
          aria-label={`${FONT_LABEL}: ${font.label}`}
          onClick={toggleRow}
        >
          {isNarrow ? "Aa" : font.label}
        </Button>
      </ToolbarButton>
    </Tooltip>
  );
};

export default FontButton;
