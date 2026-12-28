import type { ComponentType } from "react";
import ClayTile from "../components/ClayTile/ClayTile";
import ComicTile from "../components/ComicTile/ComicTile";
import MosaicTile from "../components/MosaicTile/MosaicTile";
import ScrapbookTile from "../components/ScrapbookTile/ScrapbookTile";
import { CLAY_TILES } from "./clayTiles";
import { COMIC_TILES } from "./comicTiles";
import type { InsertOptionId } from "./insertOptions";
import { MOSAIC_TILES } from "./mosaicTiles";
import { SCRAPBOOK_TILES } from "./scrapbookTiles";

export interface InsertTheme {
  /** `InsertGrid.module.css` lo usa para la separación y las esquinas. */
  id: "mosaic" | "comic" | "scrapbook" | "clay";
  /** Lo que se ve de una opción: su dibujo y su nombre. */
  Tile: ComponentType<{ optionId: InsertOptionId }>;
  images: readonly string[];
}

/**
 * Los diseños del menú «Insertar», en el orden en que los pasa su botón
 * «Cambiar diseño». El primero es el de quien no ha elegido ninguno. En
 * todos, cada opción está en el mismo sitio: solo cambia cómo se ve.
 */
export const INSERT_THEMES: readonly InsertTheme[] = [
  {
    id: "mosaic",
    Tile: MosaicTile,
    images: Object.values(MOSAIC_TILES).flatMap(({ stickers }) =>
      stickers.map(({ src }) => src)
    ),
  },
  {
    id: "comic",
    Tile: ComicTile,
    images: Object.values(COMIC_TILES).flatMap(({ sticker, name }) => [
      sticker.src,
      name.src,
    ]),
  },
  {
    id: "scrapbook",
    Tile: ScrapbookTile,
    images: Object.values(SCRAPBOOK_TILES).flatMap(({ stickers, name }) => [
      ...stickers.map(({ src }) => src),
      name.src,
    ]),
  },
  {
    id: "clay",
    Tile: ClayTile,
    images: Object.values(CLAY_TILES).flatMap(({ sticker, name }) => [
      sticker.src,
      name.src,
    ]),
  },
];
