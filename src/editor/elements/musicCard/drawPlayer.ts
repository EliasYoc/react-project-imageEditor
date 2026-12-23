import { formatTime } from "../../../lib/formatTime";
import {
  cardFont,
  drawBar,
  drawBlurredCover,
  drawCardText,
  drawCover,
  drawTitleLines,
  roundedRect,
  withShadow,
  type CardCover,
  type DrawCardStyle,
} from "./cardDrawing";
import { MUSIC_CARD_SIZES } from "./musicCardSizes";

const { width, height } = MUSIC_CARD_SIZES.player;
const PADDING = 16;
const COVER = 60;
const TEXT_X = PADDING + COVER + 12;
const TRACK_Y = 90;
const TRACK_WIDTH = width - 2 * PADDING;
const TIMES_Y = 106.5;
const CONTROLS_Y = 142;
/** Lo que sobresale el fondo desenfocado: sin bordes claros al ampliarlo. */
const BLUR_BLEED = 30;
/** Oscurece el fondo desenfocado para que el texto blanco se lea. */
const BLUR_DIMMING = "rgba(0, 0, 0, 0.32)";

/**
 * Anterior (-1) o siguiente (1): un triángulo que apunta a una barra, como
 * los iconos del boceto (22 de ancho).
 */
const drawSkip = (
  context: CanvasRenderingContext2D,
  centerX: number,
  direction: -1 | 1
) => {
  context.beginPath();
  context.moveTo(centerX - direction * 5.5, CONTROLS_Y - 7.2);
  context.lineTo(centerX - direction * 5.5, CONTROLS_Y + 7.2);
  context.lineTo(centerX + direction * 4.1, CONTROLS_Y);
  context.closePath();
  context.fill();
  drawBar(
    context,
    direction < 0 ? centerX - 7.3 : centerX + 5.1,
    CONTROLS_Y - 7.3,
    2.2,
    14.6,
    1.1
  );
};

/** Los botones de la pantalla (solo dibujo): anterior, pausa y siguiente. */
const drawControls = (context: CanvasRenderingContext2D, color: string) => {
  const center = width / 2;
  context.fillStyle = color;
  drawBar(context, center - 7.5, CONTROLS_Y - 10, 5, 20, 1.5);
  drawBar(context, center + 2.5, CONTROLS_Y - 10, 5, 20, 1.5);
  drawSkip(context, center - 56, -1);
  drawSkip(context, center + 56, 1);
};

/** El fondo del color «Carátula»: la carátula desenfocada y oscurecida. */
const drawCoverBackground = (
  context: CanvasRenderingContext2D,
  cover: CardCover
) => {
  context.save();
  roundedRect(context, 0, 0, width, height, 24);
  context.clip();
  drawBlurredCover(
    context,
    cover,
    -BLUR_BLEED,
    -BLUR_BLEED,
    width + 2 * BLUR_BLEED,
    height + 2 * BLUR_BLEED
  );
  context.fillStyle = BLUR_DIMMING;
  context.fillRect(0, 0, width, height);
  context.restore();
};

/**
 * Reproductor: como la pantalla de un reproductor, con la barra que avanza
 * con el trozo y los tiempos. En el color «Carátula», el fondo es la carátula
 * desenfocada.
 */
export const drawPlayer: DrawCardStyle = (context, frame) => {
  const { palette, seconds } = frame;
  withShadow(context, { offsetY: 10, blur: 30, opacity: 0.3 }, () => {
    roundedRect(context, 0, 0, width, height, 24);
    context.fillStyle = palette.background;
    context.fill();
  });
  if (frame.tone === "cover" && frame.cover) {
    drawCoverBackground(context, frame.cover);
  }

  withShadow(context, { offsetY: 4, blur: 12, opacity: 0.25 }, () => {
    roundedRect(context, PADDING, PADDING, COVER, COVER, 12);
    context.fillStyle = palette.background;
    context.fill();
  });
  drawCover(context, frame.cover, {
    x: PADDING,
    y: PADDING,
    size: COVER,
    radius: 12,
  });
  const isSliding = drawTitleLines(
    context,
    frame,
    { x: TEXT_X, width: width - PADDING - TEXT_X, align: "left" },
    {
      title: { font: cardFont(600, 17), size: 17, color: palette.text },
      artist: { font: cardFont(400, 13), size: 13, color: palette.secondary },
      titleY: 36.7,
      artistY: 57.7,
      titleAloneY: PADDING + COVER / 2,
    }
  );

  const progress = Math.min(1, Math.max(0, seconds / frame.clip.length));
  context.fillStyle = palette.track;
  drawBar(context, PADDING, TRACK_Y, TRACK_WIDTH, 4);
  context.fillStyle = palette.text;
  drawBar(context, PADDING, TRACK_Y, TRACK_WIDTH * progress, 4);
  context.beginPath();
  context.arc(PADDING + TRACK_WIDTH * progress, TRACK_Y + 2, 6, 0, Math.PI * 2);
  context.fill();

  const times = { font: cardFont(400, 11), size: 11, color: palette.secondary };
  const timesBox = {
    x: PADDING,
    width: TRACK_WIDTH,
    centerY: TIMES_Y,
    seconds,
  };
  drawCardText(context, formatTime(seconds), times, {
    ...timesBox,
    align: "left",
  });
  drawCardText(
    context,
    `-${formatTime(frame.clip.length - Math.floor(seconds))}`,
    times,
    { ...timesBox, align: "right" }
  );

  drawControls(context, palette.text);
  return isSliding;
};
