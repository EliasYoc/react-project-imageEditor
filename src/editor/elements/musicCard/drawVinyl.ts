import {
  cardFont,
  circle,
  drawCover,
  drawTitleLines,
  measureCardText,
  roundedRect,
  withShadow,
  type DrawCardStyle,
  type MusicCardFrame,
} from "./cardDrawing";
import { MUSIC_CARD_SIZES } from "./musicCardSizes";

const { width } = MUSIC_CARD_SIZES.vinyl;
/** La funda y el disco miden 214 de ancho: van centrados en la tarjeta. */
const LEFT = (width - 214) / 2;
const SLEEVE = 144;
const RECORD_RADIUS = 68;
const RECORD_X = LEFT + 78 + RECORD_RADIUS;
const RECORD_Y = 4 + RECORD_RADIUS;
const LABEL = 52;
/** Una vuelta del disco, en segundos. */
const TURN_SECONDS = 3.2;
/** Los surcos: una línea más clara cada 3,2 unidades. */
const GROOVE_STEP = 3.2;

const PILL_TOP = SLEEVE + 12;
const PILL_HEIGHT = 47.75;
const PILL_PADDING = 14;
const TITLE = { weight: 600, size: 15 };
const ARTIST = { weight: 400, size: 12 };

/**
 * El brillo quieto sobre el disco que gira: dos reflejos, como el
 * `conic-gradient` del boceto. Sin `createConicGradient` (Safari 16.0 o
 * anterior) no se pinta.
 */
const drawSheen = (context: CanvasRenderingContext2D) => {
  if (!context.createConicGradient) return;
  // CSS empieza arriba (20 grados) y el canvas a la derecha: 90 grados menos.
  const gradient = context.createConicGradient(
    ((20 - 90) * Math.PI) / 180,
    RECORD_X,
    RECORD_Y
  );
  const clear = "rgba(255, 255, 255, 0)";
  gradient.addColorStop(0, clear);
  gradient.addColorStop(0.08, clear);
  gradient.addColorStop(0.13, "rgba(255, 255, 255, 0.16)");
  gradient.addColorStop(0.19, clear);
  gradient.addColorStop(0.58, clear);
  gradient.addColorStop(0.63, "rgba(255, 255, 255, 0.12)");
  gradient.addColorStop(0.69, clear);
  gradient.addColorStop(1, clear);
  context.fillStyle = gradient;
  circle(context, RECORD_X, RECORD_Y, RECORD_RADIUS);
  context.fill();
};

/** El disco: los surcos, y la carátula en la etiqueta, girando. */
const drawRecord = (
  context: CanvasRenderingContext2D,
  frame: MusicCardFrame
) => {
  withShadow(context, { offsetY: 6, blur: 18, opacity: 0.35 }, () => {
    context.fillStyle = "#151515";
    circle(context, RECORD_X, RECORD_Y, RECORD_RADIUS);
    context.fill();
  });
  context.strokeStyle = "#242424";
  context.lineWidth = GROOVE_STEP / 2;
  for (
    let radius = GROOVE_STEP * 0.75;
    radius < RECORD_RADIUS;
    radius += GROOVE_STEP
  ) {
    circle(context, RECORD_X, RECORD_Y, radius);
    context.stroke();
  }

  context.save();
  context.translate(RECORD_X, RECORD_Y);
  context.rotate((2 * Math.PI * frame.seconds) / TURN_SECONDS);
  drawCover(context, frame.cover, {
    x: -LABEL / 2,
    y: -LABEL / 2,
    size: LABEL,
    radius: "circle",
  });
  context.restore();
  context.fillStyle = "#0b0b0b";
  circle(context, RECORD_X, RECORD_Y, 3);
  context.fill();
  drawSheen(context);
};

/**
 * Vinilo: la carátula como funda y el disco asomando y girando, con el
 * título debajo en una etiqueta del ancho del texto.
 */
export const drawVinyl: DrawCardStyle = (context, frame) => {
  const { palette } = frame;
  drawRecord(context, frame);
  withShadow(context, { offsetY: 8, blur: 22, opacity: 0.35 }, () => {
    roundedRect(context, LEFT, 0, SLEEVE, SLEEVE, 6);
    context.fillStyle = "#000000";
    context.fill();
  });
  drawCover(context, frame.cover, { x: LEFT, y: 0, size: SLEEVE, radius: 6 });

  const title = {
    font: cardFont(TITLE.weight, TITLE.size),
    size: TITLE.size,
    color: palette.text,
  };
  const artist = {
    font: cardFont(ARTIST.weight, ARTIST.size),
    size: ARTIST.size,
    color: palette.secondary,
  };
  const textWidth = Math.max(
    measureCardText(context, frame.title, title.font),
    frame.artist ? measureCardText(context, frame.artist, artist.font) : 0
  );
  const pillWidth = Math.min(width, textWidth + 2 * PILL_PADDING);
  const pillX = (width - pillWidth) / 2;
  withShadow(context, { offsetY: 4, blur: 14, opacity: 0.2 }, () => {
    roundedRect(context, pillX, PILL_TOP, pillWidth, PILL_HEIGHT, 14);
    context.fillStyle = palette.background;
    context.fill();
  });
  return drawTitleLines(
    context,
    frame,
    {
      x: pillX + PILL_PADDING,
      width: pillWidth - 2 * PILL_PADDING,
      align: "center",
    },
    {
      title,
      artist,
      titleY: PILL_TOP + 7 + 9.375,
      artistY: PILL_TOP + 7 + 18.75 + 7.5,
      titleAloneY: PILL_TOP + PILL_HEIGHT / 2,
    }
  );
};
