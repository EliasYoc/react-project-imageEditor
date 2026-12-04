import type { ReactNode } from "react";
import styles from "./ColorPickerRow.module.css";

interface ColorPickerRowProps {
  /** El selector de color. */
  children: ReactNode;
  /** Lo que va a su derecha: el dial del ángulo, la forma del radial o «Mezclar». */
  aside: ReactNode;
}

/** El selector de color con un control de la forma a su derecha. */
const ColorPickerRow = ({ children, aside }: ColorPickerRowProps) => (
  <div className={styles.row}>
    {children}
    <div className={styles.aside}>{aside}</div>
  </div>
);

export default ColorPickerRow;
