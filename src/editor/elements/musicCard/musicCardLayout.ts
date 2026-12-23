import type {
  MusicCardElement,
  MusicCardStyle,
  Point,
} from "../../model/types";
import { MUSIC_CARD_SIZES } from "./musicCardSizes";

/** Los estilos en el orden del panel; tocar la tarjeta pasa al siguiente. */
export const MUSIC_CARD_STYLES: readonly MusicCardStyle[] = [
  "pill",
  "player",
  "vinyl",
  "cassette",
  "polaroid",
  "wave",
];

/** El estilo que sigue a `style` (tras el último, el primero). */
export const nextMusicCardStyle = (style: MusicCardStyle) =>
  MUSIC_CARD_STYLES[
    (MUSIC_CARD_STYLES.indexOf(style) + 1) % MUSIC_CARD_STYLES.length
  ];

/** Media caja de la tarjeta, girada: de su esquina a su centro. */
const halfDiagonal = (
  style: MusicCardStyle,
  scale: number,
  rotation: number
): Point => {
  const { width, height } = MUSIC_CARD_SIZES[style];
  const radians = (rotation * Math.PI) / 180;
  const [halfWidth, halfHeight] = [(width * scale) / 2, (height * scale) / 2];
  return {
    x: halfWidth * Math.cos(radians) - halfHeight * Math.sin(radians),
    y: halfWidth * Math.sin(radians) + halfHeight * Math.cos(radians),
  };
};

/** La esquina (antes de girar) de una tarjeta con ese centro, escala y giro. */
export const musicCardCorner = (
  center: Point,
  style: MusicCardStyle,
  scale: number,
  rotation: number
): Point => {
  const half = halfDiagonal(style, scale, rotation);
  return { x: center.x - half.x, y: center.y - half.y };
};

/**
 * La tarjeta con otro estilo, sin mover su centro: cada estilo mide distinto
 * y el giro es alrededor de la esquina.
 */
export const restyleMusicCard = (
  card: MusicCardElement,
  style: MusicCardStyle
): Pick<MusicCardElement, "style" | "x" | "y"> => {
  const half = halfDiagonal(card.style, card.scale, card.rotation);
  const center = { x: card.x + half.x, y: card.y + half.y };
  return {
    style,
    ...musicCardCorner(center, style, card.scale, card.rotation),
  };
};
