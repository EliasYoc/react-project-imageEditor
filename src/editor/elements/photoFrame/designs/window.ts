import {
  black,
  createFramePainter,
  drawPhoto,
  linearGradient,
  white,
  withShadow,
  writeText,
} from "../frameCanvas";
import { longDate } from "../frameDates";

const WIDTH = 206;
const HEIGHT = 258;
const LEFT = -WIDTH / 2;
const TOP = -HEIGHT / 2;
const PHOTO_SIDE = 188.8;
const STATUS_Y = -TOP - 20;
const INK = "#17181c";
const MENUS = ["Archivo", "Edición", "Ver", "Ayuda"];

/** El borde en relieve de las ventanas antiguas: hacia fuera o hundido. */
const drawBevel = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  isRaised: boolean
) => {
  ctx.fillStyle = isRaised ? white(0.95) : black(0.45);
  ctx.fillRect(x, y, width, 1.3);
  ctx.fillRect(x, y, 1.3, height);
  ctx.fillStyle = isRaised ? black(0.5) : white(0.95);
  ctx.fillRect(x, y + height - 1.3, width, 1.3);
  ctx.fillRect(x + width - 1.3, y, 1.3, height);
};

/** El icono de una foto, a la izquierda del título. */
const drawTitleIcon = (ctx: CanvasRenderingContext2D) => {
  const [x, y] = [LEFT + 9, TOP + 8.5];
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, 13, 11);
  ctx.fillStyle = "#4bb3f0";
  ctx.fillRect(x + 1.4, y + 1.4, 10.2, 8.2);
  ctx.fillStyle = "#2f9e58";
  ctx.beginPath();
  ctx.moveTo(x + 1.4, y + 9.6);
  ctx.lineTo(x + 5.4, y + 4.1);
  ctx.lineTo(x + 8, y + 7.3);
  ctx.lineTo(x + 9.4, y + 5.9);
  ctx.lineTo(x + 11.6, y + 9.6);
  ctx.fill();
};

/** Los botones de minimizar, maximizar y cerrar (de adorno). */
const drawWindowButtons = (ctx: CanvasRenderingContext2D, face: string) => {
  const y = TOP + 6.6;
  const icons = [
    (x: number) => {
      ctx.moveTo(x + 4, y + 10.4);
      ctx.lineTo(x + 9.6, y + 10.4);
    },
    (x: number) => ctx.rect(x + 4, y + 4, 6.6, 6.2),
    (x: number) => {
      ctx.moveTo(x + 4.4, y + 4.4);
      ctx.lineTo(x + 10, y + 10);
      ctx.moveTo(x + 10, y + 4.4);
      ctx.lineTo(x + 4.4, y + 10);
    },
  ];
  icons.forEach((trace, index) => {
    const x = -LEFT - 53 + index * 16;
    ctx.fillStyle = face;
    ctx.fillRect(x, y, 14.6, 14.6);
    drawBevel(ctx, x, y, 14.6, 14.6, true);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    trace(x);
    ctx.stroke();
  });
};

const SMALL_TEXT = {
  font: "rubik",
  weight: 400,
  size: 9,
  color: INK,
  align: "left",
} as const;

const drawMenus = (ctx: CanvasRenderingContext2D) => {
  let x = LEFT + 9;
  for (const menu of MENUS) {
    writeText(ctx, menu, x, TOP + 36, SMALL_TEXT);
    x += menu.length * 4.7 + 9;
  }
};

/** Ventana: un programa de los noventa que muestra la foto. */
export const windowFrame = createFramePainter({
  size: { width: WIDTH, height: HEIGHT },
  photoSide: PHOTO_SIDE,
  tones: [
    { swatch: "#1546c0", bar: ["#0b2a8f", "#3f8fe8"], face: "#c9ccd1" },
    { swatch: "#f06bb7", bar: ["#e0489c", "#a77bf3"], face: "#f3d6ea" },
    { swatch: "#1f9a8a", bar: ["#0f766e", "#5ad1b2"], face: "#cfe5df" },
  ],
  draw: (ctx, { photo, title, date }, tone) => {
    withShadow(ctx, { opacity: 0.45, blur: 10, y: 5, x: 2 }, () => {
      ctx.fillStyle = tone.face;
      ctx.fillRect(LEFT, TOP, WIDTH, HEIGHT);
    });
    drawBevel(ctx, LEFT, TOP, WIDTH, HEIGHT, true);

    ctx.fillStyle = linearGradient(ctx, [LEFT, 0, -LEFT, 0], tone.bar);
    ctx.fillRect(LEFT + 4, TOP + 4, WIDTH - 8, 20);
    drawTitleIcon(ctx);
    if (title) {
      writeText(ctx, title, LEFT + 27, TOP + 18.2, {
        font: "rubik",
        weight: 600,
        size: 11.4,
        color: "#ffffff",
        align: "left",
        maxWidth: 116,
        minSize: 8,
      });
    }
    drawWindowButtons(ctx, tone.face);
    drawMenus(ctx);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(LEFT + 7, TOP + 41, WIDTH - 14, 194);
    drawBevel(ctx, LEFT + 7, TOP + 41, WIDTH - 14, 194, false);
    ctx.fillStyle = INK;
    ctx.fillRect(LEFT + 8.3, TOP + 42.3, WIDTH - 16.6, 191.4);
    drawPhoto(ctx, photo, -PHOTO_SIDE / 2, TOP + 42.6, PHOTO_SIDE);

    // La barra de estado, con la fecha.
    drawBevel(ctx, LEFT + 7, STATUS_Y, 126, 14, false);
    drawBevel(ctx, LEFT + 136, STATUS_Y, WIDTH - 143, 14, false);
    if (date) {
      writeText(ctx, longDate(date), LEFT + 12, STATUS_Y + 10.3, {
        ...SMALL_TEXT,
        maxWidth: 116,
      });
    }
    writeText(ctx, "100 %", LEFT + 142, STATUS_Y + 10.3, SMALL_TEXT);
  },
});
