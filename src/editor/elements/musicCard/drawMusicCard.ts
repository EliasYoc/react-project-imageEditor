import type {
  AudioClip,
  MusicCardStyle,
  MusicCardTone,
} from "../../model/types";
import type { CardCover, DrawCardStyle } from "./cardDrawing";
import { drawCassette } from "./drawCassette";
import { drawPill } from "./drawPill";
import { drawPlayer } from "./drawPlayer";
import { drawPolaroid } from "./drawPolaroid";
import { drawVinyl } from "./drawVinyl";
import { drawWave } from "./drawWave";
import { musicCardPalette, NO_COVER_COLORS } from "./musicCardPalette";
import { isMovingMusicCardStyle } from "./musicCardSizes";

const PAINTERS: Record<MusicCardStyle, DrawCardStyle> = {
  pill: drawPill,
  player: drawPlayer,
  vinyl: drawVinyl,
  cassette: drawCassette,
  polaroid: drawPolaroid,
  wave: drawWave,
};

/** Cómo se ve la tarjeta: su estilo y su color. */
export interface MusicCardLook {
  style: MusicCardStyle;
  tone: MusicCardTone;
}

/**
 * Pinta la tarjeta de `audio` en el segundo `seconds` del trozo (desde su
 * inicio), en unidades de tarjeta y con el origen en la esquina de su caja:
 * quien pinta pone antes la escala y deja sitio a la sombra
 * (`MUSIC_CARD_MARGIN`). Devuelve true si el dibujo cambia con el tiempo: el
 * estilo se mueve o algún texto se desliza.
 */
export const drawMusicCard = (
  context: CanvasRenderingContext2D,
  look: MusicCardLook,
  audio: AudioClip,
  cover: CardCover | null,
  seconds: number
) => {
  const isSliding = PAINTERS[look.style](context, {
    title: audio.title,
    artist: audio.artist || null,
    cover,
    tone: look.tone,
    palette: musicCardPalette(look.tone, cover?.colors ?? NO_COVER_COLORS),
    clip: audio,
    seconds,
  });
  return isSliding || isMovingMusicCardStyle(look.style);
};
