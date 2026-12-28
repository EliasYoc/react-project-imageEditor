import type { InsertOptionId } from "../../constants/insertOptions";
import { SCRAPBOOK_TILES } from "../../constants/scrapbookTiles";
import StickerImage from "../StickerImage/StickerImage";
import TileName from "../TileName/TileName";
import styles from "./ScrapbookTile.module.css";

/** Una opción del menú «Insertar», en el diseño Recortes: un papel pegado. */
const ScrapbookTile = ({ optionId }: { optionId: InsertOptionId }) => {
  const { paper, edge, tilt, stickers, tape, name } = SCRAPBOOK_TILES[optionId];
  return (
    <span className={styles.piece} style={{ rotate: `${tilt}deg` }}>
      {/* La sombra va en otra caja: `clip-path` recortaría también la suya. */}
      <span className={styles.shadow}>
        <span
          className={styles.paper}
          style={{ background: paper, clipPath: edge }}
        />
      </span>
      {stickers.map((sticker) => (
        <StickerImage key={sticker.src} sticker={sticker} />
      ))}
      {tape && (
        <span
          className={styles.tape}
          style={{
            backgroundColor: tape.color,
            left: tape.left,
            rotate: `${tape.tilt}deg`,
          }}
        />
      )}
      <span className={styles.name} data-below-tape={tape && ""}>
        <TileName optionId={optionId} image={name} height={34} />
      </span>
    </span>
  );
};

export default ScrapbookTile;
