import { formatTime } from "../../../lib/formatTime";
import {
  cardFont,
  drawBar,
  drawCardText,
  drawCover,
  drawTitleLines,
  measureCardText,
  roundedRect,
  withShadow,
  type DrawCardStyle,
} from "./cardDrawing";
import { waveBars } from "./musicCardMotion";
import { MUSIC_CARD_SIZES } from "./musicCardSizes";

const { width, height } = MUSIC_CARD_SIZES.wave;
const PADDING = 16;
const COVER = 36;
const TEXT_X = PADDING + COVER + 10;
const ROW_CENTER = 30;
const BAR_COUNT = 40;
const BAR_WIDTH = 3;
const WAVE_CENTER = 78;
const WAVE_HEIGHT = 40;
const BAR_STEP = (width - 2 * PADDING - BAR_WIDTH) / (BAR_COUNT - 1);

/**
 * Onda: la onda del trozo, que se va pintando del color de la tarjeta a
 * medida que suena, y el tiempo que lleva.
 */
export const drawWave: DrawCardStyle = (context, frame) => {
  const { palette, seconds, clip } = frame;
  withShadow(context, { offsetY: 8, blur: 24, opacity: 0.28 }, () => {
    roundedRect(context, 0, 0, width, height, 20);
    context.fillStyle = palette.background;
    context.fill();
  });
  drawCover(context, frame.cover, {
    x: PADDING,
    y: 12,
    size: COVER,
    radius: 8,
  });

  // El tiempo, a la derecha: su sitio es el del más ancho, con todo ceros (el 1
  // es más estrecho), para que quepa siempre y el título no cambie de ancho.
  const time = { font: cardFont(400, 12), size: 12, color: palette.secondary };
  const timeWidth = measureCardText(
    context,
    formatTime(clip.length).replace(/\d/g, "0"),
    time.font
  );
  const timeX = width - PADDING - timeWidth;
  drawCardText(context, formatTime(seconds), time, {
    x: timeX,
    width: timeWidth,
    centerY: ROW_CENTER,
    align: "right",
  });
  const isSliding = drawTitleLines(
    context,
    frame,
    { x: TEXT_X, width: timeX - 10 - TEXT_X, align: "left" },
    {
      title: { font: cardFont(600, 14), size: 14, color: palette.text },
      artist: { font: cardFont(400, 12), size: 12, color: palette.secondary },
      titleY: 21.8,
      artistY: 39.4,
      titleAloneY: ROW_CENTER,
    }
  );

  const played = seconds / clip.length;
  waveBars(clip, BAR_COUNT).forEach((level, index) => {
    const barHeight = level * WAVE_HEIGHT;
    context.fillStyle =
      (index + 0.5) / BAR_COUNT <= played ? palette.accent : palette.track;
    drawBar(
      context,
      PADDING + index * BAR_STEP,
      WAVE_CENTER - barHeight / 2,
      BAR_WIDTH,
      barHeight
    );
  });
  return isSliding;
};
