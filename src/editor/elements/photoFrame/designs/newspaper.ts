import { createRandom } from "../../../engine/brushes/random";
import {
  black,
  createFramePainter,
  grainPattern,
  linearGradient,
  white,
  withShadow,
  writeText,
} from "../frameCanvas";
import { longDate } from "../frameDates";

const WIDTH = 214;
const HEIGHT = 290;
const LEFT = -WIDTH / 2;
const TOP = -HEIGHT / 2;
const PHOTO = { x: -82, y: TOP + 61, side: 164 };

const grayPhotos = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

/** La foto en blanco y negro, hecha una vez por foto. */
const grayPhoto = (photo: HTMLCanvasElement) => {
  const cached = grayPhotos.get(photo);
  if (cached) return cached;
  const gray = document.createElement("canvas");
  gray.width = photo.width;
  gray.height = photo.height;
  const grayContext = gray.getContext("2d");
  if (!grayContext) return photo;
  grayContext.drawImage(photo, 0, 0);
  // Quita el color sin `ctx.filter`, que Safari no tiene.
  grayContext.globalCompositeOperation = "saturation";
  grayContext.fillStyle = "#808080";
  grayContext.fillRect(0, 0, gray.width, gray.height);
  grayPhotos.set(photo, gray);
  return gray;
};

const drawPaper = (ctx: CanvasRenderingContext2D, color: string) => {
  withShadow(ctx, { opacity: 0.4, blur: 11, y: 5 }, () => {
    ctx.fillStyle = color;
    ctx.fillRect(LEFT, TOP, WIDTH, HEIGHT);
  });
  ctx.fillStyle = grainPattern(ctx, 0.09, 41);
  ctx.fillRect(LEFT, TOP, WIDTH, HEIGHT);
  // El doblez del centro y la sombra del lomo.
  ctx.fillStyle = linearGradient(
    ctx,
    [LEFT, 0, -LEFT, 0],
    [
      [0, black(0.1)],
      [0.06, black(0)],
      [0.5, black(0.05)],
      [0.52, white(0.12)],
      [1, black(0.03)],
    ]
  );
  ctx.fillRect(LEFT, TOP, WIDTH, HEIGHT);
};

/** Tres columnas de renglones, desde `top` hasta el pie de la página. */
const drawColumns = (
  ctx: CanvasRenderingContext2D,
  top: number,
  ink: string
) => {
  const random = createRandom(19);
  ctx.save();
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.5;
  for (let column = 0; column < 3; column++) {
    for (let line = 0; top + line * 4.6 <= -TOP - 10; line++) {
      const isLastOfParagraph = line % 5 === 4;
      const width = isLastOfParagraph ? 26 + random() * 20 : 56 + random() * 3;
      ctx.fillRect(LEFT + 13 + column * 64, top + line * 4.6, width, 1.7);
    }
  }
  ctx.restore();
};

/** Periódico: la foto en blanco y negro en la portada, con el título de titular. */
export const newspaper = createFramePainter({
  size: { width: WIDTH, height: HEIGHT },
  photoSide: PHOTO.side,
  tones: [
    { swatch: "#e6e4de", paper: "#ebe9e3", ink: "#1b1a18" },
    { swatch: "#efe0c0", paper: "#f2e6cb", ink: "#2a1f12" },
    { swatch: "#f6cdb2", paper: "#fbdac4", ink: "#2b1812" },
  ],
  draw: (ctx, { photo, title, date }, tone) => {
    const { x, y, side } = PHOTO;
    const text = { font: "cinzel", color: tone.ink } as const;
    drawPaper(ctx, tone.paper);
    writeText(ctx, "EL DIARIO", 0, TOP + 33, {
      ...text,
      weight: 900,
      size: 31,
      maxWidth: 186,
    });
    ctx.fillStyle = tone.ink;
    ctx.fillRect(LEFT + 12, TOP + 40, WIDTH - 24, 1.8);
    ctx.fillRect(LEFT + 12, TOP + 54.4, WIDTH - 24, 0.7);
    writeText(ctx, "EDICIÓN ESPECIAL", date ? LEFT + 13 : 0, TOP + 51, {
      ...text,
      weight: 700,
      size: 7.4,
      align: date ? "left" : "center",
    });
    if (date) {
      writeText(ctx, longDate(date), -LEFT - 13, TOP + 51, {
        ...text,
        weight: 700,
        size: 7.8,
        align: "right",
        maxWidth: 100,
      });
    }

    ctx.save();
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(grayPhoto(photo), x, y, side, side);
    // El color del papel, como la tinta impresa en él.
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = tone.paper;
    ctx.fillRect(x, y, side, side);
    ctx.restore();
    ctx.strokeStyle = tone.ink;
    ctx.lineWidth = 0.7;
    ctx.strokeRect(x, y, side, side);

    const bottom = y + side;
    if (title) {
      writeText(ctx, title.toUpperCase(), 0, bottom + 24, {
        ...text,
        weight: 900,
        size: 23,
        maxWidth: 188,
        minSize: 12,
      });
    }
    drawColumns(ctx, bottom + (title ? 33 : 9), tone.ink);
  },
});
