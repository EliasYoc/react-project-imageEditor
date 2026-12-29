import { createRandom } from "../../../engine/brushes/random";
import {
  black,
  createFramePainter,
  drawPhoto,
  linearGradient,
  white,
  withShadow,
  writeText,
} from "../frameCanvas";
import { numericDate } from "../frameDates";

const LEFT = -118;
const TOP = -109;
const WIDTH = 236;
const HEIGHT = 218;
const PHOTO_SIDE = 160;
const HALF_PHOTO = PHOTO_SIDE / 2;
/** Lo que se ve de los fotogramas de al lado, y qué parte de la foto es. */
const NEIGHBOR = { width: 29, share: 0.18 };

/** La tira, con sus perforaciones arriba y abajo (se rellena con «evenodd»). */
const stripPath = () => {
  const strip = new Path2D();
  strip.rect(LEFT, TOP, WIDTH, HEIGHT);
  for (let index = 0; index < 13; index++) {
    for (const y of [TOP + 5, -TOP - 14.5]) {
      strip.roundRect(LEFT + 5.2 + index * 17.8, y, 11, 9.5, 2.2);
    }
  }
  return strip;
};

/** Los fotogramas de al lado: los bordes de la misma foto, más oscuros. */
const drawNeighbors = (
  ctx: CanvasRenderingContext2D,
  photo: HTMLCanvasElement
) => {
  const { width, share } = NEIGHBOR;
  const side = photo.width;
  for (const { sourceX, x } of [
    { sourceX: side * (1 - share), x: LEFT },
    { sourceX: 0, x: -LEFT - width },
  ]) {
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.drawImage(
      photo,
      sourceX,
      0,
      side * share,
      side,
      x,
      -HALF_PHOTO,
      width,
      PHOTO_SIDE
    );
    ctx.restore();
    ctx.fillStyle = black(0.42);
    ctx.fillRect(x, -HALF_PHOTO, width, PHOTO_SIDE);
  }
};

/** El código de barras del borde de abajo, siempre el mismo. */
const drawBarcode = (ctx: CanvasRenderingContext2D, color: string) => {
  const random = createRandom(5);
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.85;
  let x = 36;
  while (x < HALF_PHOTO - 2) {
    const width = 0.9 + random() * 2;
    ctx.fillRect(x, -TOP - 25.4, width, 6.6);
    x += width + 1 + random() * 1.8;
  }
  ctx.restore();
};

/** Película: un fotograma de carrete, con el título y la fecha en los bordes. */
export const film = createFramePainter({
  size: { width: WIDTH, height: HEIGHT },
  photoSide: PHOTO_SIDE,
  tones: [
    { swatch: "#17130f", strip: ["#231d18", "#120e0b"], ink: "#ffa62b" },
    { swatch: "#8a4b22", strip: ["#a35c2d", "#743a17"], ink: "#ffe3a8" },
    { swatch: "#163a4d", strip: ["#1f506a", "#102c3c"], ink: "#a7f0ff" },
  ],
  draw: (ctx, { photo, title, date }, tone) => {
    const strip = stripPath();
    withShadow(ctx, { opacity: 0.4, blur: 11, y: 4 }, () => {
      ctx.fillStyle = linearGradient(ctx, [0, TOP, 0, -TOP], tone.strip);
      ctx.fill(strip, "evenodd");
    });
    drawNeighbors(ctx, photo);
    drawPhoto(ctx, photo, -HALF_PHOTO, -HALF_PHOTO, PHOTO_SIDE, 3);
    // Dos franjas de brillo.
    ctx.fillStyle = linearGradient(
      ctx,
      [LEFT, TOP, -LEFT, -TOP],
      [
        [0, white(0.12)],
        [0.3, white(0)],
        [0.62, white(0.07)],
        [0.8, white(0)],
        [1, white(0)],
      ]
    );
    ctx.fill(strip, "evenodd");

    const text = { font: "sourceCodePro", color: tone.ink } as const;
    if (title) {
      writeText(ctx, title.toUpperCase(), 1 - HALF_PHOTO, TOP + 25.4, {
        ...text,
        weight: 700,
        size: 10,
        align: "left",
        maxWidth: 128,
        minSize: 7,
      });
    }
    writeText(ctx, "▸ 24A", HALF_PHOTO - 1, TOP + 25.4, {
      ...text,
      weight: 600,
      size: 8,
      align: "right",
    });
    if (date) {
      writeText(ctx, numericDate(date), 1 - HALF_PHOTO, -TOP - 18.6, {
        ...text,
        weight: 700,
        size: 10,
        align: "left",
      });
    }
    drawBarcode(ctx, tone.ink);
  },
});
