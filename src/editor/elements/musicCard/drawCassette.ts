import {
  circle,
  drawTitleLines,
  roundedRect,
  tapeFont,
  withShadow,
  type DrawCardStyle,
} from "./cardDrawing";
import { MUSIC_CARD_SIZES } from "./musicCardSizes";

const { width, height } = MUSIC_CARD_SIZES.cassette;
const LABEL = { x: 12, y: 10, width: 238, height: 110 };
const LABEL_PAPER = "#f3ead7";
const WINDOW = { x: 64, y: 74, width: 134, height: 38 };
const REEL_RADIUS = 14;
const REEL_Y = WINDOW.y + WINDOW.height / 2;
const REEL_XS = [
  WINDOW.x + 6 + REEL_RADIUS,
  WINDOW.x + WINDOW.width - 6 - REEL_RADIUS,
];
/** Una vuelta de las bobinas, en segundos. */
const TURN_SECONDS = 2.4;
const DARK = "#2a2622";
const REEL_PAPER = "#e9e2d4";
const SPOKE = "#6f675b";

/** Un ángulo de CSS (desde arriba, en grados) en radianes del canvas. */
const cssAngle = (degrees: number) => ((degrees - 90) * Math.PI) / 180;

/** Una bobina: un disco claro con seis radios oscuros y el centro hueco. */
const drawReel = (
  context: CanvasRenderingContext2D,
  x: number,
  turn: number
) => {
  context.fillStyle = REEL_PAPER;
  circle(context, x, REEL_Y, REEL_RADIUS);
  context.fill();
  context.fillStyle = SPOKE;
  for (let spoke = 0; spoke < 6; spoke++) {
    const from = cssAngle(spoke * 60 + 42) + turn;
    const to = cssAngle(spoke * 60 + 60) + turn;
    context.beginPath();
    context.moveTo(x, REEL_Y);
    context.arc(x, REEL_Y, 8.8, from, to);
    context.closePath();
    context.fill();
  }
  context.fillStyle = DARK;
  circle(context, x, REEL_Y, 3.6);
  context.fill();
};

/**
 * Casete: la cinta del color de la tarjeta, con el título escrito a mano en
 * la etiqueta y las bobinas girando en la ventana.
 */
export const drawCassette: DrawCardStyle = (context, frame) => {
  const { palette } = frame;
  withShadow(context, { offsetY: 10, blur: 26, opacity: 0.3 }, () => {
    roundedRect(context, 0, 0, width, height, 14);
    context.fillStyle = palette.shell;
    context.fill();
  });
  context.fillStyle = palette.screw;
  for (const [x, y] of [
    [8, 8],
    [width - 8, 8],
    [8, height - 8],
    [width - 8, height - 8],
  ]) {
    circle(context, x, y, 3);
    context.fill();
  }

  context.save();
  roundedRect(context, LABEL.x, LABEL.y, LABEL.width, LABEL.height, 8);
  context.clip();
  context.fillStyle = LABEL_PAPER;
  context.fillRect(LABEL.x, LABEL.y, LABEL.width, LABEL.height);
  context.fillStyle = palette.accent;
  context.fillRect(LABEL.x, LABEL.y, LABEL.width, 8);
  context.restore();

  const isSliding = drawTitleLines(
    context,
    frame,
    { x: LABEL.x + 12, width: LABEL.width - 24, align: "left" },
    {
      title: { font: tapeFont(700, 18), size: 18, color: "#2b2b2b" },
      artist: { font: tapeFont(400, 13), size: 13, color: "#5a5a5a" },
      titleY: 32.8,
      artistY: 51.1,
      titleAloneY: 32.8,
    }
  );

  context.fillStyle = DARK;
  roundedRect(context, WINDOW.x, WINDOW.y, WINDOW.width, WINDOW.height, 19);
  context.fill();
  context.fillStyle = "#5a3b26";
  const tapeX = REEL_XS[0] + REEL_RADIUS + 6;
  roundedRect(
    context,
    tapeX,
    REEL_Y - 6,
    REEL_XS[1] - REEL_RADIUS - 6 - tapeX,
    12,
    3
  );
  context.fill();
  const turn = (2 * Math.PI * frame.seconds) / TURN_SECONDS;
  for (const x of REEL_XS) drawReel(context, x, turn);

  // La parte de abajo, donde la cinta asoma: un trapecio en sombra.
  context.fillStyle = "rgba(0, 0, 0, 0.2)";
  context.beginPath();
  context.moveTo(56 + 13.5, height - 24);
  context.lineTo(56 + 136.5, height - 24);
  context.lineTo(56 + 150, height);
  context.lineTo(56, height);
  context.closePath();
  context.fill();
  return isSliding;
};
