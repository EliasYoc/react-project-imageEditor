import {
  black,
  createFramePainter,
  drawPhoto,
  fillDisc,
  grainPattern,
  linearGradient,
  radialGradient,
  roundRectPath,
  withShadow,
  writeText,
  type FrameContent,
} from "../frameCanvas";
import { longDate } from "../frameDates";

/** De un clavo a otro. */
const ROPE_HALF = 121;
const PAPER = { width: 178, height: 214, top: -5 };
const PHOTO = { x: -78, y: 7, side: 156 };
const LIGHTS_X = [-102, -80, -30, 0, 30, 80, 102];

interface ClotheslineTone {
  swatch: string;
  paper: readonly string[];
  ink: string;
  soft: string;
  rope: readonly [string, string];
  pin: readonly [string, string];
  hasLights?: boolean;
}

/** La altura de la cuerda en `x`: cuelga por el centro. */
const ropeY = (x: number) => -106 + 17 * (1 - (x / ROPE_HALF) ** 2);

const ropePath = () => {
  const path = new Path2D();
  path.moveTo(-ROPE_HALF, ropeY(ROPE_HALF));
  for (let x = -110; x <= ROPE_HALF; x += 11) path.lineTo(x, ropeY(x));
  return path;
};

const drawRope = (
  ctx: CanvasRenderingContext2D,
  [dark, light]: readonly [string, string]
) => {
  const rope = ropePath();
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  withShadow(ctx, { opacity: 0.35, blur: 5, y: 5 }, () => {
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = dark;
    ctx.stroke(rope);
  });
  // Las hebras.
  ctx.lineCap = "butt";
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = light;
  ctx.setLineDash([2.6, 2.2]);
  ctx.stroke(rope);
  ctx.setLineDash([]);

  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    // La punta que sobra y el clavo.
    ctx.strokeStyle = dark;
    ctx.beginPath();
    ctx.moveTo(side * ROPE_HALF, -105);
    ctx.quadraticCurveTo(side * 126, -92, side * 120, -82);
    ctx.stroke();
    const nailX = side * ROPE_HALF;
    withShadow(ctx, { opacity: 0.5, blur: 3, y: 2 }, () =>
      fillDisc(
        ctx,
        nailX,
        -106,
        5,
        radialGradient(
          ctx,
          [nailX, -106, 5.4],
          ["#f4f5f7", "#9297a0", "#50545c"],
          [nailX - 1.8, -108]
        )
      )
    );
  }
  ctx.restore();
};

/** La foto en su papel, un poco torcida. */
const drawPrint = (
  ctx: CanvasRenderingContext2D,
  { photo, title, date }: FrameContent,
  tone: ClotheslineTone
) => {
  const { width, height, top } = PAPER;
  const { x, y, side } = PHOTO;
  ctx.save();
  ctx.translate(0, ropeY(0));
  ctx.rotate(-0.035);
  withShadow(ctx, { opacity: 0.36, blur: 12, y: 6 }, () => {
    ctx.fillStyle = linearGradient(ctx, [0, top, 0, top + height], tone.paper);
    ctx.fill(roundRectPath(-width / 2, top, width, height, 1.5));
  });
  ctx.fillStyle = grainPattern(ctx, 0.06);
  ctx.fillRect(-width / 2, top, width, height);
  drawPhoto(ctx, photo, x, y, side);
  ctx.strokeStyle = black(0.2);
  ctx.lineWidth = 0.7;
  ctx.strokeRect(x, y, side, side);

  const hasBoth = title && date;
  const text = { font: "indieFlower", weight: 400, maxWidth: 158 } as const;
  if (title) {
    writeText(ctx, title, 0, hasBoth ? 183 : 193, {
      ...text,
      size: 23,
      color: tone.ink,
    });
  }
  if (date) {
    writeText(ctx, longDate(date), 0, hasBoth ? 201 : 191, {
      ...text,
      size: hasBoth ? 13 : 17,
      color: hasBoth ? tone.soft : tone.ink,
    });
  }
  ctx.restore();
};

/** Una pinza de madera con su muelle, en el origen. */
const drawPin = (
  ctx: CanvasRenderingContext2D,
  [light, dark]: readonly [string, string]
) => {
  withShadow(ctx, { opacity: 0.42, blur: 4, y: 2.4 }, () => {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-6.4, -15);
    ctx.lineTo(6.4, -15);
    ctx.lineTo(5, 23);
    ctx.lineTo(-5, 23);
    ctx.closePath();
    ctx.fill();
  });
  for (const side of [-1, 1]) {
    ctx.fillStyle = linearGradient(
      ctx,
      [0, 0, side * 6.4, 0],
      side < 0 ? [dark, light] : [light, dark]
    );
    ctx.beginPath();
    ctx.moveTo(side * 0.7, -10);
    ctx.lineTo(side * 2.4, -15);
    ctx.lineTo(side * 6.4, -15);
    ctx.lineTo(side * 5.2, 23);
    ctx.lineTo(side * 0.5, 23);
    ctx.closePath();
    ctx.fill();
  }
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(70, 35, 5, 0.5)";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(0, 23);
  ctx.stroke();
  // El muelle.
  ctx.lineWidth = 1.5;
  ["#8f959e", "#f1f3f6", "#8f959e"].forEach((color, index) => {
    const y = -1.4 + index * 1.7;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(-6.2, y);
    ctx.lineTo(6.2, y);
    ctx.stroke();
  });
};

const drawPins = (
  ctx: CanvasRenderingContext2D,
  colors: readonly [string, string]
) => {
  for (const { x, lift, angle } of [
    { x: -56, lift: 1, angle: -0.09 },
    { x: 56, lift: -1, angle: 0.05 },
  ]) {
    ctx.save();
    ctx.translate(x, ropeY(x) + lift);
    ctx.rotate(angle);
    drawPin(ctx, colors);
    ctx.restore();
  }
};

/** Las bombillas de la cuerda, encendidas. */
const drawLights = (ctx: CanvasRenderingContext2D) => {
  for (const x of LIGHTS_X) {
    const y = ropeY(x) + 6;
    fillDisc(
      ctx,
      x,
      y + 3,
      17,
      radialGradient(
        ctx,
        [x, y + 3, 17],
        [
          "rgba(255, 205, 90, 0.62)",
          "rgba(255, 190, 70, 0.18)",
          "rgba(255, 190, 70, 0)",
        ]
      )
    );
    ctx.fillStyle = "#23382a";
    ctx.fill(roundRectPath(x - 2, y - 5.4, 4, 4.6, 1));
    ctx.beginPath();
    ctx.ellipse(x, y + 3.2, 3.5, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = radialGradient(
      ctx,
      [x, y + 3.2, 5],
      ["#fffbe6", "#ffe08a", "#ffb93a"]
    );
    ctx.fill();
  }
};

/** Tendedero: la foto colgada de una cuerda con dos pinzas. */
export const clothesline = createFramePainter<ClotheslineTone>({
  size: { width: 262, height: 266 },
  photoSide: PHOTO.side,
  tones: [
    {
      swatch: "#fbfaf6",
      paper: ["#ffffff", "#f2efe7"],
      ink: "#33303a",
      soft: "#726e78",
      rope: ["#8a6a42", "#d9bb8c"],
      pin: ["#e8c48d", "#b9854a"],
    },
    {
      swatch: "#c79d6d",
      paper: ["#d6ae7e", "#c19464"],
      ink: "#33200f",
      soft: "#54381f",
      rope: ["#5c4a38", "#a48e74"],
      pin: ["#f0dcbd", "#c49f6e"],
    },
    {
      swatch: "#ffd66b",
      paper: ["#ffffff", "#f4eee0"],
      ink: "#33303a",
      soft: "#726e78",
      rope: ["#23382a", "#4b6b55"],
      pin: ["#e8c48d", "#b9854a"],
      hasLights: true,
    },
  ],
  draw: (ctx, content, tone) => {
    drawRope(ctx, tone.rope);
    drawPrint(ctx, content, tone);
    drawPins(ctx, tone.pin);
    if (tone.hasLights) drawLights(ctx);
  },
});
