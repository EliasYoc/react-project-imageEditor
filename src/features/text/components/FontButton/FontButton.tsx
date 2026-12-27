import { Button } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { Tooltip } from "../../../../components/ui/Tooltip";
import { getFont } from "../../../../editor/elements/fonts";
import type { TextStyle } from "../../../../editor/model/types";
import { useMediaQuery } from "../../../../hooks/useMediaQuery";
import {
  NARROW_TOOLBAR_QUERY,
  TEXT_PANEL_LABEL,
} from "../../constants/textToolbar";
import styles from "./FontButton.module.css";

interface FontButtonProps extends Pick<TextStyle, "fontId"> {
  onClick: () => void;
}

/**
 * El botón que abría «Fuente y estilo» antes del engranaje: muestra el nombre
 * de la fuente, escrito en ella, y «Aa» en pantallas estrechas. Se conserva
 * sin mostrarse (ver `IS_FONT_BUTTON_SHOWN`).
 */
const FontButton = ({ fontId, onClick }: FontButtonProps) => {
  const isNarrow = useMediaQuery(NARROW_TOOLBAR_QUERY);
  const font = getFont(fontId);
  return (
    <Tooltip label={TEXT_PANEL_LABEL}>
      <ToolbarButton>
        <Button
          size="sm"
          className={isNarrow ? styles.short : styles.name}
          style={{ fontFamily: font.family }}
          aria-haspopup="dialog"
          aria-label={`Fuente: ${font.label}`}
          onClick={onClick}
        >
          {isNarrow ? "Aa" : font.label}
        </Button>
      </ToolbarButton>
    </Tooltip>
  );
};

export default FontButton;
