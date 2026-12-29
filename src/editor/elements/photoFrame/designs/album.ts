import type { CalendarDay } from "../../../model/types";
import { createRandom } from "../../../engine/brushes/random";
import { clearShadow, strokeIcon } from "../../timeDate/stickerCanvas";
import {
  HEART_ICON,
  createFramePainter,
  drawPhoto,
  grainPattern,
  withShadow,
  writeText,
} from "../frameCanvas";
import { shortDate } from "../frameDates";

/** La hoja: 4 unidades más pequeña que el marco por cada lado. */
const PAGE = { x: -108, y: -124, width: 216, height: 248 };
const PHOTO_SIDE = 160;

interface AlbumTone {
  swatch: string;
  page: string;
  ink: string;
  tape: readonly [string, string];
  doodle: string;
  hasGrid?: boolean;
}

/** La hoja, con el borde de abajo arrancado. */
const pagePath = () => {
  const { x, y, width, height } = PAGE;
  const random = createRandom(53);
  const bottom = y + height - 4;
  const path = new Path2D();
  path.moveTo(x, y);
  path.lineTo(x + width, y);
  path.lineTo(x + width, bottom);
  for (let index = 40; index >= 0; index--) {
    path.lineTo(x + (width * index) / 40, bottom + (random() - 0.5) * 6);
  }
  path.closePath();
  return path;
};

const drawPage = (ctx: CanvasRenderingContext2D, tone: AlbumTone) => {
  const { x, y, width, height } = PAGE;
  const page = pagePath();
  withShadow(ctx, { opacity: 0.4, blur: 11, y: 5 }, () => {
    ctx.fillStyle = tone.page;
    ctx.fill(page);
  });
  ctx.save();
  ctx.clip(page);
  if (tone.hasGrid) {
    ctx.fillStyle = "rgba(70, 120, 200, 0.2)";
    for (let line = 0; line < width; line += 11) {
      ctx.fillRect(x + line, y, 0.7, height);
    }
    for (let line = 0; line < height; line += 11) {
      ctx.fillRect(x, y + line, width, 0.7);
    }
  }
  ctx.fillStyle = grainPattern(ctx, tone.hasGrid ? 0.03 : 0.11, 61);
  ctx.fillRect(x, y, width, height);
  ctx.restore();
};

/** Un trozo de cinta de papel con los extremos en zigzag. */
const drawTape = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string
) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  withShadow(ctx, { opacity: 0.25, blur: 2.5, y: 1 }, () => {
    ctx.beginPath();
    for (const side of [1, -1]) {
      for (let index = 0; index <= 6; index++) {
        const isNotch = index % 2 === 1;
        ctx.lineTo(
          side * (isNotch ? 25.6 : 28),
          side * (-8.5 + (17 * index) / 6)
        );
      }
    }
    ctx.closePath();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = color;
    ctx.fill();
    clearShadow(ctx);
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = "#ffffff";
    for (let stripe = -20; stripe <= 20; stripe += 10) {
      ctx.fillRect(stripe - 1.6, -8, 3.2, 16);
    }
  });
  ctx.restore();
};

/** La foto con su borde blanco, un poco torcida y pegada con dos cintas. */
const drawTapedPhoto = (
  ctx: CanvasRenderingContext2D,
  photo: HTMLCanvasElement,
  [leftTape, rightTape]: readonly [string, string]
) => {
  ctx.save();
  ctx.translate(0, -21);
  ctx.rotate(0.035);
  withShadow(ctx, { opacity: 0.4, blur: 6, y: 3 }, () => {
    ctx.fillStyle = "#fffefa";
    ctx.fillRect(-87, -87, 174, 174);
  });
  drawPhoto(ctx, photo, -PHOTO_SIDE / 2, -PHOTO_SIDE / 2, PHOTO_SIDE);
  drawTape(ctx, -78, -78, -0.72, leftTape);
  drawTape(ctx, 78, -78, 0.72, rightTape);
  ctx.restore();
};

/** La etiqueta de la fecha, centrada en `x`. */
const drawDateLabel = (
  ctx: CanvasRenderingContext2D,
  date: CalendarDay,
  x: number
) => {
  ctx.save();
  ctx.translate(x, 93);
  ctx.rotate(-0.05);
  withShadow(ctx, { opacity: 0.35, blur: 2.5, y: 1.2 }, () => {
    ctx.fillStyle = "#fffdf5";
    ctx.fillRect(-38, -9.5, 76, 19);
  });
  writeText(ctx, shortDate(date), 0, 4.2, {
    font: "specialElite",
    weight: 400,
    size: 11,
    color: "#25221d",
    maxWidth: 70,
  });
  ctx.restore();
};

/** El corazón dibujado a mano, abajo a la derecha. */
const drawDoodle = (ctx: CanvasRenderingContext2D, color: string) => {
  ctx.save();
  ctx.translate(94, 72);
  ctx.rotate(0.2);
  ctx.strokeStyle = color;
  strokeIcon(ctx, [HEART_ICON], -7.44, -7.44, 14.88, 3);
  ctx.restore();
};

/** Álbum: una hoja de recortes, con la foto pegada con cinta. */
export const album = createFramePainter<AlbumTone>({
  size: { width: 224, height: 256 },
  photoSide: PHOTO_SIDE,
  tones: [
    {
      swatch: "#c69a69",
      page: "#cda373",
      ink: "#2b1a0d",
      tape: ["#ff9fb2", "#8fd3c8"],
      doodle: "#fffaf0",
    },
    {
      swatch: "#232327",
      page: "#29292e",
      ink: "#fff7e6",
      tape: ["#ffd166", "#7cc6fe"],
      doodle: "#ffd166",
    },
    {
      swatch: "#f3f6fb",
      page: "#f8fafd",
      ink: "#28324a",
      tape: ["#b9a4f5", "#ffc37d"],
      doodle: "#ef5d7a",
      hasGrid: true,
    },
  ],
  draw: (ctx, { photo, title, date }, tone) => {
    drawPage(ctx, tone);
    drawTapedPhoto(ctx, photo, tone.tape);
    const hasBoth = title && date;
    if (title) {
      writeText(ctx, title, hasBoth ? -96 : 0, 97, {
        font: "permanentMarker",
        weight: 400,
        size: hasBoth ? 21 : 25,
        color: tone.ink,
        align: hasBoth ? "left" : "center",
        maxWidth: hasBoth ? 112 : 176,
        minSize: 11,
      });
    }
    if (date) drawDateLabel(ctx, date, hasBoth ? 62 : 0);
    drawDoodle(ctx, tone.doodle);
  },
});
