import {
  INSERT_OPTION_LABELS,
  type InsertOptionId,
} from "../../constants/insertOptions";
import { MOSAIC_TILES } from "../../constants/mosaicTiles";
import StickerImage from "../StickerImage/StickerImage";
import styles from "./MosaicTile.module.css";

/** Una opción del menú «Insertar», en el diseño Mosaico. */
const MosaicTile = ({ optionId }: { optionId: InsertOptionId }) => {
  const { background, color, stickers } = MOSAIC_TILES[optionId];
  return (
    <span className={styles.tile} style={{ background, color }}>
      {stickers.map((sticker) => (
        <StickerImage key={sticker.src} sticker={sticker} />
      ))}
      <span className={styles.name}>{INSERT_OPTION_LABELS[optionId]}</span>
    </span>
  );
};

export default MosaicTile;
