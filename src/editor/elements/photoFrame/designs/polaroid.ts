import {
  black,
  createFramePainter,
  drawPhoto,
  glossGradient,
  grainPattern,
  linearGradient,
  roundRectPath,
  withShadow,
  writeText,
} from "../frameCanvas";
import { longDate } from "../frameDates";

const PHOTO = { x: -81, y: -100, side: 162 };
const MAX_TEXT_WIDTH = 160;

/** Polaroid: papel blanco con el pie ancho y el texto a mano. */
export const polaroid = createFramePainter({
  size: { width: 190, height: 228 },
  photoSide: PHOTO.side,
  tones: [
    {
      swatch: "#fbfaf6",
      paper: ["#ffffff", "#f3f1ea"],
      ink: "#2c2b38",
      soft: "#6d6b78",
    },
    {
      swatch: "#f7c9d2",
      paper: ["#fbdbe1", "#f3c3ce"],
      ink: "#5b1f35",
      soft: "#8a4a60",
    },
    {
      swatch: "#1d1d21",
      paper: ["#2a2a2f", "#18181b"],
      ink: "#f7f4ec",
      soft: "#b3b0a8",
    },
  ],
  draw: (ctx, { photo, title, date }, tone) => {
    const { x, y, side } = PHOTO;
    const paper = roundRectPath(-95, -114, 190, 228, 3);
    withShadow(ctx, { opacity: 0.38, blur: 13, y: 5 }, () => {
      ctx.fillStyle = linearGradient(ctx, [0, -114, 0, 114], tone.paper);
      ctx.fill(paper);
    });
    ctx.fillStyle = grainPattern(ctx, 0.05);
    ctx.fill(paper);

    drawPhoto(ctx, photo, x, y, side);
    ctx.fillStyle = glossGradient(ctx, [x, y, x + side, y + side], {
      from: 0.28,
      to: 0.05,
      edge: 0.38,
    });
    ctx.fillRect(x, y, side, side);
    ctx.strokeStyle = black(0.22);
    ctx.lineWidth = 0.8;
    ctx.strokeRect(x, y, side, side);

    if (title) {
      writeText(ctx, title, 0, date ? 89 : 96, {
        font: "caveat",
        weight: 700,
        size: 29,
        color: tone.ink,
        maxWidth: MAX_TEXT_WIDTH,
      });
    }
    if (date) {
      writeText(ctx, longDate(date), 0, title ? 105 : 94, {
        font: "caveat",
        weight: 500,
        size: title ? 15 : 21,
        color: title ? tone.soft : tone.ink,
        maxWidth: MAX_TEXT_WIDTH,
      });
    }
  },
});
