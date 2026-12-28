import { COMIC_TILES } from "../../constants/comicTiles";
import type { InsertOptionId } from "../../constants/insertOptions";
import StickerImage from "../StickerImage/StickerImage";
import TileName from "../TileName/TileName";
import styles from "./ComicTile.module.css";

/** Una opción del menú «Insertar», en el diseño Cómic: una viñeta. */
const ComicTile = ({ optionId }: { optionId: InsertOptionId }) => {
  const { shape, background, sticker, name, captionTop, captionLeft } =
    COMIC_TILES[optionId];
  return (
    <>
      <span className={styles.ink} style={{ clipPath: shape }} />
      <span className={styles.fill} style={{ clipPath: shape, background }} />
      <StickerImage sticker={sticker} />
      <span
        className={styles.caption}
        style={{ top: captionTop, left: captionLeft }}
      >
        <TileName optionId={optionId} image={name} height={22} />
      </span>
    </>
  );
};

export default ComicTile;
