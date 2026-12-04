import { ToggleGroup } from "radix-ui";
import { useEffect, useRef } from "react";
import { Button } from "../../../../components/ui/Button";
import { ensureFont } from "../../../../editor/elements/fontLoader";
import { FONTS, type FontId } from "../../../../editor/elements/fonts";
import type { TextElement } from "../../../../editor/model/types";
import { editTextStyle } from "../../../../editor/stage/editTextStyle";
import { NORMAL_WEIGHT } from "../../utils/fontWeight";
import styles from "./FontPicker.module.css";

/** Desplaza la lista para que la fuente elegida quede en el centro. */
const centerChosenFont = (list: HTMLElement) => {
  // Radix marca la elegida con data-state (como en el CSS).
  const chosen = list.querySelector<HTMLElement>('[data-state="on"]');
  if (!chosen) return;
  const listBox = list.getBoundingClientRect();
  const chosenBox = chosen.getBoundingClientRect();
  list.scrollLeft +=
    chosenBox.left + chosenBox.width / 2 - (listBox.left + listBox.width / 2);
};

/**
 * Lista de fuentes del texto seleccionado. Cada fuente se muestra escrita en
 * su propio tipo; al abrir la lista se descargan todas (son WOFF2 pequeños y
 * solo el subconjunto latino).
 *
 * Es un grupo de opción única accesible: Tab entra en la fuente elegida, las
 * flechas mueven el foco entre fuentes y Enter o Espacio elige la enfocada
 * (antes cada fuente era una parada de Tab).
 *
 * La lista se desplaza en horizontal: al abrirla, y al elegir otro texto con
 * ella abierta, se lleva la fuente elegida al centro.
 */
const FontPicker = ({ text }: { text: TextElement }) => {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(
    function loadFontsAndShowChosen() {
      let isCancelled = false;
      // Cada columna mide lo que el nombre de su fuente, y eso cambia al
      // cargarse la fuente: se centra la elegida cuando ya están todas.
      void Promise.all(
        FONTS.map((font) => ensureFont(font.id, NORMAL_WEIGHT))
      ).then(() => {
        if (!isCancelled && listRef.current) centerChosenFont(listRef.current);
      });
      return () => {
        isCancelled = true;
      };
    },
    [text.id]
  );

  return (
    <ToggleGroup.Root
      ref={listRef}
      type="single"
      aria-label="Fuentes"
      value={text.fontId}
      // Volver a pulsar la fuente elegida no la deselecciona (llegaría "").
      onValueChange={(fontId) =>
        fontId && editTextStyle(text.id, { fontId: fontId as FontId })
      }
      className={styles.fontList}
    >
      {FONTS.map((font) => (
        <ToggleGroup.Item key={font.id} value={font.id} asChild>
          <Button
            className={styles.font}
            style={{ fontFamily: font.family, fontWeight: text.fontWeight }}
          >
            {font.label}
          </Button>
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
};

export default FontPicker;
