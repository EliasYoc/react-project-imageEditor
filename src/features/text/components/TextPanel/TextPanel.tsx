import { Section } from "../../../../components/ui/Section";
import type { TextElement } from "../../../../editor/model/types";
import FontPicker from "../FontPicker/FontPicker";
import TextPreview from "../TextPreview/TextPreview";
import TextStylePanel from "../TextStylePanel/TextStylePanel";
import styles from "./TextPanel.module.css";

/**
 * Panel "Fuente y estilo" del texto seleccionado, de arriba abajo: la vista
 * previa (fija al hacer scroll), la lista de fuentes y la sección «Estilo»
 * (interlineado y efectos). El grosor y la alineación son botones de la barra
 * (`TextToolbar`).
 */
const TextPanel = ({ text }: { text: TextElement }) => (
  <div className={styles.panel}>
    <TextPreview text={text} />
    <FontPicker text={text} />
    <Section title="Estilo" className={styles.style}>
      <TextStylePanel text={text} />
    </Section>
  </div>
);

export default TextPanel;
