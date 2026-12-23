import type { MusicCardStyle, Size } from "../../model/types";

/**
 * Lo que mide cada estilo de la tarjeta, en «unidades de tarjeta» (los
 * píxeles de los bocetos aprobados). La escala del elemento las lleva a
 * píxeles del documento. La Polaroid mide su marco ya girado.
 */
export const MUSIC_CARD_SIZES: Record<MusicCardStyle, Size> = {
  pill: { width: 262, height: 68 },
  player: { width: 280, height: 173 },
  vinyl: { width: 230, height: 204 },
  cassette: { width: 262, height: 160 },
  polaroid: { width: 194, height: 234 },
  wave: { width: 276, height: 112 },
};

/**
 * Lo que sobresale la sombra de la tarjeta por cada lado, en unidades de
 * tarjeta (la más grande, la del Reproductor: 30 de desenfoque y 10 hacia
 * abajo). Se pinta fuera de su caja, para que el marco de selección mida
 * solo la tarjeta.
 */
export const MUSIC_CARD_MARGIN = 40;

/** Los estilos que se mueven solos; la Polaroid, solo si su texto se desliza. */
const MOVING_STYLES: ReadonlySet<MusicCardStyle> = new Set([
  "pill",
  "player",
  "vinyl",
  "cassette",
  "wave",
]);

/** El estilo se mueve aunque sus textos quepan. */
export const isMovingMusicCardStyle = (style: MusicCardStyle) =>
  MOVING_STYLES.has(style);
