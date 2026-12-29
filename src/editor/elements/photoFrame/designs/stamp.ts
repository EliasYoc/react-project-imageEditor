import type { CalendarDay } from "../../../model/types";
import {
  dateOf,
  monthShortName,
  padTwo,
  upperCase,
} from "../../timeDate/timeDateFormat";
import {
  createFramePainter,
  drawPhoto,
  fillDisc,
  grainPattern,
  white,
  withShadow,
  writeText,
} from "../frameCanvas";

const WIDTH = 200;
const HEIGHT = 226;
const LEFT = -WIDTH / 2;
const TOP = -HEIGHT / 2;
const PHOTO = { x: -84, y: TOP + 16, side: 168 };
/** Las muescas de cada lado. */
const NOTCHES = { across: 16, down: 18, radius: 3.5 };

/** El papel, con el borde picado como el de un sello. */
const paperPath = () => {
  const { across, down, radius } = NOTCHES;
  const [stepX, stepY] = [WIDTH / across, HEIGHT / down];
  const path = new Path2D();
  path.moveTo(LEFT, TOP);
  for (let i = 0; i < across; i++) {
    path.arc(LEFT + stepX * (i + 0.5), TOP, radius, Math.PI, 0, true);
  }
  path.lineTo(-LEFT, TOP);
  for (let i = 0; i < down; i++) {
    const y = TOP + stepY * (i + 0.5);
    path.arc(-LEFT, y, radius, -Math.PI / 2, Math.PI / 2, true);
  }
  path.lineTo(-LEFT, -TOP);
  for (let i = across - 1; i >= 0; i--) {
    path.arc(LEFT + stepX * (i + 0.5), -TOP, radius, 0, Math.PI, true);
  }
  path.lineTo(LEFT, -TOP);
  for (let i = down - 1; i >= 0; i--) {
    const y = TOP + stepY * (i + 0.5);
    path.arc(LEFT, y, radius, Math.PI / 2, -Math.PI / 2, true);
  }
  path.closePath();
  return path;
};

/** Los dos círculos del matasellos y sus ondas. */
const strokePostmark = (ctx: CanvasRenderingContext2D) => {
  for (const [radius, lineWidth] of [
    [33, 1.7],
    [29.4, 0.9],
  ]) {
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 1.6;
  for (let wave = 0; wave < 5; wave++) {
    ctx.beginPath();
    for (let x = 0; x <= 78; x += 3) {
      ctx.lineTo(-37 - x, -18 + wave * 9 + Math.sin(x / 5.6) * 2.6);
    }
    ctx.stroke();
  }
};

/** El matasellos con la fecha, encima de la foto. */
const drawPostmark = (
  ctx: CanvasRenderingContext2D,
  date: CalendarDay,
  ink: string
) => {
  ctx.save();
  ctx.translate(48, TOP + 50);
  ctx.rotate(-0.2);
  // Un borde claro debajo: si no, la tinta se pierde en una foto oscura.
  ctx.strokeStyle = white(0.55);
  ctx.save();
  ctx.translate(0.8, 0.8);
  strokePostmark(ctx);
  ctx.restore();
  fillDisc(ctx, 0, 0, 32, white(0.62));

  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.92;
  strokePostmark(ctx);
  const text = { font: "rubik", color: ink } as const;
  const small = { ...text, weight: 700, size: 10, spacing: 1 };
  writeText(ctx, padTwo(date.day), 0, 7.5, { ...text, weight: 800, size: 25 });
  writeText(ctx, upperCase(monthShortName(dateOf(date))), 0, -14.5, small);
  writeText(ctx, String(date.year), 0, 20.5, small);
  ctx.restore();
};

/** Sello: un sello de correos, con la fecha en el matasellos. */
export const stamp = createFramePainter({
  size: { width: WIDTH, height: HEIGHT },
  photoSide: PHOTO.side,
  tones: [
    { swatch: "#23418f", ink: "#1f3b8c", paper: "#fdfbf4" },
    { swatch: "#b3262d", ink: "#ab1f28", paper: "#fdf8ef" },
    { swatch: "#1f6b47", ink: "#1a6040", paper: "#fbfcf3" },
  ],
  draw: (ctx, { photo, title, date }, tone) => {
    const { x, y, side } = PHOTO;
    const paper = paperPath();
    withShadow(ctx, { opacity: 0.4, blur: 10, y: 4 }, () => {
      ctx.fillStyle = tone.paper;
      ctx.fill(paper);
    });
    ctx.fillStyle = grainPattern(ctx, 0.05);
    ctx.fill(paper);
    drawPhoto(ctx, photo, x, y, side);
    ctx.strokeStyle = tone.ink;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 2, y - 2, side + 4, side + 4);

    const text = { font: "cinzel", color: tone.ink } as const;
    if (title) {
      writeText(ctx, title, -85, 94, {
        ...text,
        weight: 700,
        size: 17,
        align: "left",
        maxWidth: 112,
      });
    }
    ["CORREO", "AÉREO"].forEach((line, index) =>
      writeText(ctx, line, 85, 86 + index * 10, {
        ...text,
        weight: 800,
        size: 9,
        spacing: 0.6,
        align: "right",
      })
    );
    if (date) drawPostmark(ctx, date, tone.ink);
  },
});
