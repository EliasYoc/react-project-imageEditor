import { createRandom } from "../../../engine/brushes/random";
import {
  createFramePainter,
  drawPhoto,
  fillDisc,
  grainPattern,
  radialGradient,
  withShadow,
  writeText,
} from "../frameCanvas";
import { longDate } from "../frameDates";

/** El papel: 3 unidades más pequeño que el marco por cada lado. */
const PAPER = { left: -99, top: -137, right: 99, bottom: 137 };
const PHOTO = { x: -78, y: -78, side: 156 };
const EDGE_STEPS = 26;

/** El papel roto: los cuatro lados con picos al azar, siempre los mismos. */
const tornPaperPath = () => {
  const { left, top, right, bottom } = PAPER;
  const random = createRandom(97);
  const path = new Path2D();
  const tearTo = (x0: number, y0: number, x1: number, y1: number) => {
    const isVertical = x0 === x1;
    for (let i = 0; i <= EDGE_STEPS; i++) {
      const progress = i / EDGE_STEPS;
      const tear = random() < 0.14 ? 4.4 : 1.7;
      const across = (random() - 0.5) * tear;
      const along = (random() - 0.5) * tear * 0.3;
      path.lineTo(
        x0 + (x1 - x0) * progress + (isVertical ? across : along),
        y0 + (y1 - y0) * progress + (isVertical ? along : across)
      );
    }
  };
  tearTo(left, top, right, top);
  tearTo(right, top, right, bottom);
  tearTo(right, bottom, left, bottom);
  tearTo(left, bottom, left, top);
  path.closePath();
  return path;
};

/** Unas manchas de humedad en el papel. */
const drawStains = (ctx: CanvasRenderingContext2D) => {
  const { left, top, right, bottom } = PAPER;
  const random = createRandom(11);
  for (let index = 0; index < 6; index++) {
    const x = left + random() * (right - left);
    const y = top + random() * (bottom - top);
    const radius = 14 + random() * 26;
    ctx.fillStyle = radialGradient(
      ctx,
      [x, y, radius],
      [
        "rgba(110, 60, 15, 0.16)",
        "rgba(110, 60, 15, 0.07)",
        "rgba(110, 60, 15, 0)",
      ]
    );
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
};

const drawNails = (ctx: CanvasRenderingContext2D) => {
  for (const [x, y] of [
    [-88, -125],
    [88, -126],
  ]) {
    withShadow(ctx, { opacity: 0.55, blur: 2.4, y: 1.6 }, () =>
      fillDisc(
        ctx,
        x,
        y,
        3.6,
        radialGradient(
          ctx,
          [x, y, 4],
          ["#d9d4cb", "#77706a", "#3a3531"],
          [x - 1.2, y - 1.4]
        )
      )
    );
  }
};

/** Se busca: un cartel del oeste, con la foto amarillenta. */
export const wanted = createFramePainter({
  size: { width: 204, height: 280 },
  photoSide: PHOTO.side,
  tones: [
    {
      swatch: "#e0bd85",
      paper: ["#f3dcae", "#dfb97c", "#a8743a"],
      ink: "#3a200c",
    },
    {
      swatch: "#b98352",
      paper: ["#cf9f6d", "#b98352", "#79481f"],
      ink: "#24110a",
    },
    {
      swatch: "#cfcac0",
      paper: ["#ece8df", "#cfcac0", "#8d877b"],
      ink: "#23211e",
    },
  ],
  draw: (ctx, { photo, title, date }, tone) => {
    const { x, y, side } = PHOTO;
    const paper = tornPaperPath();
    withShadow(ctx, { opacity: 0.45, blur: 12, y: 5 }, () => {
      ctx.fillStyle = tone.paper[1];
      ctx.fill(paper);
    });
    ctx.fillStyle = radialGradient(
      ctx,
      [0, 0, 178],
      [
        [0, tone.paper[0]],
        [0.55, tone.paper[1]],
        [1, tone.paper[2]],
      ]
    );
    ctx.fill(paper);
    ctx.fillStyle = grainPattern(ctx, 0.13, 23);
    ctx.fill(paper);
    ctx.save();
    ctx.clip(paper);
    drawStains(ctx);
    ctx.restore();

    writeText(ctx, "SE BUSCA", 0, -96, {
      font: "specialElite",
      weight: 400,
      size: 38,
      color: tone.ink,
      maxWidth: 180,
    });
    ctx.fillStyle = tone.ink;
    ctx.fillRect(-84, -90, 168, 1.6);
    ctx.fillRect(-84, -86.6, 168, 0.7);

    drawPhoto(ctx, photo, x, y, side);
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = "rgba(240, 205, 150, 0.5)";
    ctx.fillRect(x, y, side, side);
    ctx.restore();
    ctx.strokeStyle = tone.ink;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(x, y, side, side);

    if (title) {
      writeText(ctx, title.toUpperCase(), 0, date ? 106 : 112, {
        font: "cinzel",
        weight: 900,
        size: 27,
        color: tone.ink,
        maxWidth: 170,
        minSize: 13,
      });
    }
    if (date) {
      const text = title ? `Visto el ${longDate(date)}` : longDate(date);
      writeText(ctx, text, 0, title ? 124 : 109, {
        font: "specialElite",
        weight: 400,
        size: title ? 10.6 : 15,
        color: tone.ink,
        maxWidth: 170,
      });
    }
    drawNails(ctx);
  },
});
