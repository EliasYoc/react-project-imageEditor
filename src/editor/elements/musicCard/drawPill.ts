import {
  cardFont,
  drawBar,
  drawCover,
  drawTitleLines,
  roundedRect,
  withShadow,
  type DrawCardStyle,
  type TitleLayout,
} from "./cardDrawing";
import { energyAt, eqBarHeights } from "./musicCardMotion";
import { MUSIC_CARD_SIZES } from "./musicCardSizes";

const { width, height } = MUSIC_CARD_SIZES.pill;
const COVER = 52;
const BAR_WIDTH = 3.5;
const BAR_GAP = 3;
const BAR_MAX = 22;
const BARS_X = width - 16 - (4 * BAR_WIDTH + 3 * BAR_GAP);
const TEXT_X = 8 + COVER + 12;

/**
 * Píldora: la carátula, el título y el artista en poco sitio, con unas
 * barras que suben y bajan con la fuerza de la música.
 */
export const drawPill: DrawCardStyle = (context, frame) => {
  const { palette, seconds } = frame;
  withShadow(context, { offsetY: 8, blur: 24, opacity: 0.28 }, () => {
    roundedRect(context, 0, 0, width, height, 20);
    context.fillStyle = palette.background;
    context.fill();
  });
  drawCover(context, frame.cover, { x: 8, y: 8, size: COVER, radius: 12 });

  const layout: TitleLayout = {
    title: { font: cardFont(600, 16), size: 16, color: palette.text },
    artist: { font: cardFont(400, 13), size: 13, color: palette.secondary },
    titleY: 24.7,
    artistY: 45.1,
    titleAloneY: height / 2,
  };
  const isSliding = drawTitleLines(
    context,
    frame,
    { x: TEXT_X, width: BARS_X - 12 - TEXT_X, align: "left" },
    layout
  );

  context.fillStyle = palette.accent;
  const bottom = height / 2 + BAR_MAX / 2;
  eqBarHeights(energyAt(frame.clip, seconds), seconds).forEach(
    (level, index) => {
      const barHeight = level * BAR_MAX;
      drawBar(
        context,
        BARS_X + index * (BAR_WIDTH + BAR_GAP),
        bottom - barHeight,
        BAR_WIDTH,
        barHeight,
        2
      );
    }
  );
  return isSliding;
};
