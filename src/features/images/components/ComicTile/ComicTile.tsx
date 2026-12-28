import { useState } from "react";
import { COMIC_TILES } from "../../constants/comicTiles";
import {
  INSERT_OPTION_LABELS,
  type InsertOptionId,
} from "../../constants/insertOptions";
import StickerImage from "../StickerImage/StickerImage";
import styles from "./ComicTile.module.css";

/**
 * Una opción del menú «Insertar», en el diseño Cómic. Su nombre es una imagen
 * para no descargar una fuente más; si no carga (sin conexión), se escribe
 * con la letra de la app en la misma cartela.
 */
const ComicTile = ({ optionId }: { optionId: InsertOptionId }) => {
  const { shape, background, sticker, name, captionTop, captionLeft } =
    COMIC_TILES[optionId];
  const [hasNameFailed, setHasNameFailed] = useState(false);
  const label = INSERT_OPTION_LABELS[optionId];
  return (
    <>
      <span className={styles.ink} style={{ clipPath: shape }} />
      <span className={styles.fill} style={{ clipPath: shape, background }} />
      <StickerImage sticker={sticker} />
      <span
        className={styles.caption}
        style={{ top: captionTop, left: captionLeft }}
      >
        {hasNameFailed ? (
          label
        ) : (
          <img
            className={styles.name}
            src={name.src}
            width={name.width}
            height={22}
            alt={label}
            draggable={false}
            onError={() => setHasNameFailed(true)}
          />
        )}
      </span>
    </>
  );
};

export default ComicTile;
