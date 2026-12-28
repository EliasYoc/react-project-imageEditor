import { CLAY_TILES } from "../../constants/clayTiles";
import type { InsertOptionId } from "../../constants/insertOptions";
import StickerImage from "../StickerImage/StickerImage";
import TileName from "../TileName/TileName";
import styles from "./ClayTile.module.css";

/** Una opción del menú «Insertar», en el diseño Plastilina: un bloque. */
const ClayTile = ({ optionId }: { optionId: InsertOptionId }) => {
  const { color, sticker, name } = CLAY_TILES[optionId];
  return (
    <span className={styles.block} style={{ backgroundColor: color }}>
      <StickerImage sticker={sticker} />
      <span className={styles.name}>
        <TileName optionId={optionId} image={name} height={20} />
      </span>
    </span>
  );
};

export default ClayTile;
