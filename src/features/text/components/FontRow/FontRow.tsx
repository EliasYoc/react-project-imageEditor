import { useCallback } from "react";
import { ensureFont } from "../../../../editor/elements/fontLoader";
import { FONTS, type FontId } from "../../../../editor/elements/fonts";
import type { TextElement } from "../../../../editor/model/types";
import { editTextStyle } from "../../../../editor/stage/editTextStyle";
import { FONT_LABEL } from "../../constants/textToolbar";
import WheelRow from "../WheelRow/WheelRow";

/** La fila de fuentes, cada una escrita en su tipo. La abre «Fuente». */
const FontRow = ({ text }: { text: TextElement }) => {
  const { id: textId, fontId: chosenId, fontWeight } = text;

  const pickFont = (fontId: FontId, isStillPicked: () => boolean) => {
    void ensureFont(fontId, fontWeight).then(() => {
      if (!isStillPicked()) return;
      // Un gesto pasa por varias fuentes, pero es un solo paso del historial.
      editTextStyle(
        textId,
        { fontId, barStyle: { fontId } },
        `font-row:${textId}`
      );
    });
  };

  // Cada fuente mide lo que su nombre, y eso cambia al descargarse.
  const loadFonts = useCallback(
    () => Promise.all(FONTS.map(({ id }) => ensureFont(id, fontWeight))),
    [fontWeight]
  );

  return (
    <WheelRow
      label={FONT_LABEL}
      items={FONTS.map(({ id, label, family }) => ({
        id,
        content: label,
        style: { fontFamily: family, fontWeight },
      }))}
      chosenId={chosenId}
      textId={textId}
      onPick={pickFont}
      loadItems={loadFonts}
    />
  );
};

export default FontRow;
