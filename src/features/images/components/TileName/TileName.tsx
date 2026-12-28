import { useState } from "react";
import {
  INSERT_OPTION_LABELS,
  type InsertOptionId,
} from "../../constants/insertOptions";
import type { NameImage } from "../../constants/tileSticker";
import styles from "./TileName.module.css";

export interface TileNameProps {
  optionId: InsertOptionId;
  image: NameImage;
  height: number;
}

/**
 * El nombre de una opción del menú «Insertar», dibujado con la letra de su
 * diseño: así no se descarga una fuente entera para siete palabras. Si la
 * imagen no carga (sin conexión), se escribe con la letra de la app.
 */
const TileName = ({ optionId, image, height }: TileNameProps) => {
  const [hasFailed, setHasFailed] = useState(false);
  const label = INSERT_OPTION_LABELS[optionId];
  if (hasFailed) return label;
  return (
    <img
      className={styles.image}
      src={image.src}
      width={image.width}
      height={height}
      alt={label}
      draggable={false}
      onError={() => setHasFailed(true)}
    />
  );
};

export default TileName;
