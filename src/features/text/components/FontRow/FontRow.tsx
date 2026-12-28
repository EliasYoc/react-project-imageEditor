import { ToggleGroup } from "radix-ui";
import { Button } from "../../../../components/ui/Button";
import { FONTS, type FontId } from "../../../../editor/elements/fonts";
import type { TextElement } from "../../../../editor/model/types";
import TextEditingControls from "../../../../editor/stage/textEditor/TextEditingControls";
import { FONT_LABEL } from "../../constants/textToolbar";
import { useFontRow } from "../../hooks/useFontRow";
import { useToolbarText } from "../../hooks/useToolbarText";
import { useFontRowStore } from "../../stores/fontRowStore";
import styles from "./FontRow.module.css";

/**
 * Las fuentes, cada una escrita en su tipo. Se elige al deslizar la fila (la
 * que queda en el centro), al pulsar una, con la rueda del ratón o con las
 * flechas del teclado.
 */
const FontWheel = ({ text }: { text: TextElement }) => {
  const { listRef, pickFont, ...listEvents } = useFontRow(text);
  return (
    <TextEditingControls>
      <ToggleGroup.Root
        ref={listRef}
        type="single"
        loop={false}
        aria-label={FONT_LABEL}
        value={text.fontId}
        // Al pulsar la fuente elegida llega "": no se deselecciona.
        onValueChange={(fontId) => pickFont((fontId || text.fontId) as FontId)}
        className={styles.row}
        {...listEvents}
      >
        {FONTS.map(({ id, label, family }) => (
          <ToggleGroup.Item key={id} value={id} asChild>
            <Button
              className={styles.font}
              style={{ fontFamily: family, fontWeight: text.fontWeight }}
              // Las flechas mueven el foco: la enfocada es la elegida.
              onFocus={() => pickFont(id)}
            >
              {label}
            </Button>
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </TextEditingControls>
  );
};

/** La fila de fuentes, encima de la barra del texto. La abre «Fuente». */
const FontRow = () => {
  const isOpen = useFontRowStore((state) => state.isOpen);
  const text = useToolbarText();
  return isOpen && text ? <FontWheel text={text} /> : null;
};

export default FontRow;
