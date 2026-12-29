import { Button } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { Tooltip } from "../../../../components/ui/Tooltip";
import { getFont } from "../../../../editor/elements/fonts";
import type { TextStyle } from "../../../../editor/model/types";
import { useFontReady } from "../../../../editor/stage/elementHooks";
import { useMediaQuery } from "../../../../hooks/useMediaQuery";
import { classNames } from "../../../../lib/classNames";
import { FONT_LABEL, NARROW_TOOLBAR_QUERY } from "../../constants/textToolbar";
import { useTextRowStore } from "../../stores/textRowStore";
import {
  FONT_NAME_SIZE,
  fitFontName,
  type FontNameFit,
} from "../../utils/fitFontName";
import styles from "./FontButton.module.css";

type FontIdProps = Pick<TextStyle, "fontId">;

/** Ancho del nombre: siempre el mismo, para que la barra no se mueva. */
const NAME_WIDTH = 80;
/** Peso del nombre: el de los botones. */
const NAME_WEIGHT = 400;

let measuringContext: CanvasRenderingContext2D | null = null;

const measureName = (text: string, family: string) => {
  measuringContext ??= document.createElement("canvas").getContext("2d");
  if (!measuringContext) return 0;
  measuringContext.font = `${NAME_WEIGHT} ${FONT_NAME_SIZE}px ${family}`;
  return measuringContext.measureText(text).width;
};

/**
 * Mientras se descarga la fuente, el nombre va en la de reserva: medirlo no
 * serviría, y se corta si no cabe.
 */
const FIT_WHILE_LOADING: FontNameFit = {
  fontSize: FONT_NAME_SIZE,
  isCut: true,
};

/** El nombre de la fuente, del tamaño con que se ve entero (`fitFontName`). */
const FontName = ({ fontId }: FontIdProps) => {
  const { label, family } = getFont(fontId);
  const isReady = useFontReady(fontId, NAME_WEIGHT);
  const { fontSize, isCut } = isReady
    ? fitFontName(label, NAME_WIDTH, (text) => measureName(text, family))
    : FIT_WHILE_LOADING;
  return (
    <span
      className={classNames(styles.name, isCut && styles.cut)}
      style={{ width: NAME_WIDTH, fontSize }}
    >
      {label}
    </span>
  );
};

/**
 * «Fuente»: abre y cierra la fila de fuentes (`FontRow`), encima de la barra.
 * Muestra el nombre de la fuente, escrito en ella, y «Aa» en pantallas
 * estrechas.
 */
const FontButton = ({ fontId }: FontIdProps) => {
  const isNarrow = useMediaQuery(NARROW_TOOLBAR_QUERY);
  const isRowOpen = useTextRowStore((state) => state.openRow === "font");
  const toggleRow = useTextRowStore((state) => state.toggle);
  const font = getFont(fontId);
  return (
    <Tooltip label={FONT_LABEL}>
      <ToolbarButton>
        <Button
          size="sm"
          className={classNames(
            styles.button,
            isNarrow ? styles.short : styles.long
          )}
          style={{ fontFamily: font.family }}
          aria-expanded={isRowOpen}
          aria-label={`${FONT_LABEL}: ${font.label}`}
          onClick={() => toggleRow("font")}
        >
          {isNarrow ? "Aa" : <FontName fontId={fontId} />}
        </Button>
      </ToolbarButton>
    </Tooltip>
  );
};

export default FontButton;
