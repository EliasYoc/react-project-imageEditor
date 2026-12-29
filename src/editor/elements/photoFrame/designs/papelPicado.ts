import {
  createFramePainter,
  drawPhoto,
  grainPattern,
  linearGradient,
  white,
  withShadow,
  writeText,
} from "../frameCanvas";
import { shortDate } from "../frameDates";

const LEFT = -104;
const RIGHT = 104;
const TOP = -128;
/** Donde empiezan los picos redondos del borde de abajo. */
const BOTTOM = 112;
const SCALLOPS = 6;
const SCALLOP_WIDTH = (RIGHT - LEFT) / SCALLOPS;
const PHOTO = { x: -77, y: TOP + 29, side: 154 };

const addDot = (path: Path2D, x: number, y: number, radius: number) => {
  path.moveTo(x + radius, y);
  path.arc(x, y, radius, 0, Math.PI * 2);
};

const addDiamond = (
  path: Path2D,
  x: number,
  y: number,
  halfWidth: number,
  halfHeight: number
) => {
  path.moveTo(x, y - halfHeight);
  path.lineTo(x + halfWidth, y);
  path.lineTo(x, y + halfHeight);
  path.lineTo(x - halfWidth, y);
  path.closePath();
};

/** Una flor de ocho pétalos. */
const addFlower = (path: Path2D, x: number, y: number) => {
  for (let index = 0; index < 8; index++) {
    const angle = (index * Math.PI) / 4;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const at = (along: number, across: number): [number, number] => [
      x + along * cos - across * sin,
      y + along * sin + across * cos,
    ];
    path.moveTo(...at(3, 0));
    path.quadraticCurveTo(...at(7.5, -5), ...at(15, 0));
    path.quadraticCurveTo(...at(7.5, 5), ...at(3, 0));
  }
};

/** El papel con sus recortes (se rellena con «evenodd»: los recortes, vacíos). */
const cutPaperPath = () => {
  const path = new Path2D();
  path.moveTo(LEFT, TOP);
  path.lineTo(RIGHT, TOP);
  path.lineTo(RIGHT, BOTTOM);
  const scallopX = (index: number) => LEFT + SCALLOP_WIDTH * (index + 0.5);
  for (let index = SCALLOPS - 1; index >= 0; index--) {
    path.arc(scallopX(index), BOTTOM, SCALLOP_WIDTH / 2, 0, Math.PI);
  }
  path.closePath();

  for (let index = 0; index < 9; index++) {
    const x = LEFT + 12 + index * 23;
    if (index % 2) addDot(path, x, TOP + 13, 3.4);
    else addDiamond(path, x, TOP + 13, 5, 7);
  }
  for (const x of [LEFT + 12, RIGHT - 12]) {
    for (let index = 0; index < 9; index++) {
      const y = TOP + 34 + index * 18.4;
      if (index % 2) addDot(path, x, y, 2.8);
      else addDiamond(path, x, y, 4.6, 7.4);
    }
  }
  for (const x of [LEFT + 25, RIGHT - 25]) addFlower(path, x, 81);
  for (let index = 0; index < SCALLOPS; index++) {
    const x = scallopX(index);
    addDiamond(path, x, BOTTOM - 0.5, 3.4, 5);
    addDot(path, x, BOTTOM + 9, 2.3);
    addDot(path, x - 8, BOTTOM + 4, 1.7);
    addDot(path, x + 8, BOTTOM + 4, 1.7);
  }
  return path;
};

/** Papel picado: papel de colores recortado, colgado de un hilo. */
export const papelPicado = createFramePainter({
  size: { width: 226, height: 280 },
  photoSide: PHOTO.side,
  tones: [
    { swatch: "#ec1c7c", paper: ["#fb3b95", "#d60f6b"], ink: "#ffffff" },
    { swatch: "#ff8a00", paper: ["#ffa22b", "#ef7200"], ink: "#3d1500" },
    { swatch: "#00a7a0", paper: ["#14c3ba", "#008a86"], ink: "#ffffff" },
  ],
  draw: (ctx, { photo, title, date }, tone) => {
    const { x, y, side } = PHOTO;
    const paper = cutPaperPath();
    const height = BOTTOM + SCALLOP_WIDTH - TOP;
    withShadow(ctx, { opacity: 0.32, blur: 8, y: 4 }, () => {
      const end = BOTTOM + SCALLOP_WIDTH / 2;
      ctx.fillStyle = linearGradient(ctx, [0, TOP, 0, end], tone.paper);
      ctx.fill(paper, "evenodd");
    });
    ctx.save();
    ctx.clip(paper, "evenodd");
    ctx.fillStyle = grainPattern(ctx, 0.06, 3);
    ctx.fillRect(LEFT, TOP, RIGHT - LEFT, height);
    // Los dobleces.
    ctx.fillStyle = white(0.1);
    for (const foldX of [-52, 0, 52]) ctx.fillRect(foldX, TOP, 0.9, height);
    ctx.restore();

    // El hilo.
    ctx.strokeStyle = "#f7f3e8";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-112, TOP - 3);
    ctx.quadraticCurveTo(0, TOP + 4, 112, TOP - 3);
    ctx.stroke();

    withShadow(ctx, { opacity: 0.35, blur: 5, y: 2 }, () => {
      ctx.fillStyle = "#fffdf6";
      ctx.fillRect(x - 4, y - 4, side + 8, side + 8);
    });
    drawPhoto(ctx, photo, x, y, side);

    const hasBoth = title && date;
    const text = {
      font: "lobsterTwo",
      weight: 700,
      color: tone.ink,
      maxWidth: 118,
    } as const;
    if (title) {
      writeText(ctx, title, 0, hasBoth ? 83 : 90, {
        ...text,
        size: 25,
        minSize: 12,
      });
    }
    if (date) {
      writeText(ctx, shortDate(date), 0, hasBoth ? 98 : 88, {
        ...text,
        size: hasBoth ? 13 : 19,
      });
    }
  },
});
