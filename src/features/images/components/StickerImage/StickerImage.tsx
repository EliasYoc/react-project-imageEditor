import type { TileSticker } from "../../constants/tileSticker";
import styles from "./StickerImage.module.css";

/** El dibujo de una opción del menú «Insertar», en su sitio. Solo adorna. */
const StickerImage = ({ sticker }: { sticker: TileSticker }) => {
  const { src, width, height, top, left, right, tilt = 0 } = sticker;
  return (
    <img
      className={styles.sticker}
      src={src}
      width={width}
      height={height}
      alt=""
      draggable={false}
      data-side={right === undefined ? "left" : "right"}
      // Sin conexión y sin guardar: mejor nada que el icono de imagen rota.
      onError={(event) => {
        event.currentTarget.hidden = true;
      }}
      style={{ top, left, right, rotate: `${tilt}deg` }}
    />
  );
};

export default StickerImage;
