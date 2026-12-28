import { fillIcon, strokeIcon } from "../../timeDate/stickerCanvas";
import {
  HEART_ICON,
  createFramePainter,
  drawPhoto,
  fillDisc,
  linearGradient,
  roundRectPath,
  withShadow,
  writeText,
} from "../frameCanvas";
import { longDate } from "../frameDates";

const WIDTH = 198;
const HEIGHT = 272;
const LEFT = -WIDTH / 2;
const TOP = -HEIGHT / 2;
const AVATAR = { x: LEFT + 24, y: TOP + 23 };

/** Los iconos de debajo de la foto, en una caja de 24. */
const BUBBLE = "M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Z";
const SEND = "M21 3 10.5 13.5M21 3l-6.6 18-3.9-7.5L3 9.6Z";
const SAVE = "M6 3h12v18l-6-4.6L6 21Z";
const ICON = { y: -TOP - 23, size: 17.28 };

/** La foto en pequeño dentro de un aro de colores. */
const drawAvatar = (
  ctx: CanvasRenderingContext2D,
  photo: HTMLCanvasElement,
  card: string
) => {
  const { x, y } = AVATAR;
  const ring = linearGradient(
    ctx,
    [x - 14, y + 14, x + 14, y - 14],
    ["#ffb13d", "#f0385e", "#9b38d6"]
  );
  fillDisc(ctx, x, y, 15.4, ring);
  fillDisc(ctx, x, y, 13.6, card);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 12.2, 0, Math.PI * 2);
  ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, x - 14, y - 14, 28, 28);
  ctx.restore();
};

const drawIcons = (ctx: CanvasRenderingContext2D, ink: string) => {
  const { y, size } = ICON;
  ctx.fillStyle = "#f0284a";
  fillIcon(ctx, HEART_ICON, LEFT + 11, y, size);
  ctx.strokeStyle = ink;
  for (const [path, x] of [
    [BUBBLE, LEFT + 36],
    [SEND, LEFT + 61],
    [SAVE, -LEFT - 28],
  ] as const) {
    strokeIcon(ctx, [path], x, y, size, 2);
  }
};

/** Publicación: la foto como en una red social. */
export const post = createFramePainter({
  size: { width: WIDTH, height: HEIGHT },
  photoSide: WIDTH,
  tones: [
    { swatch: "#ffffff", card: "#ffffff", ink: "#15161a", soft: "#676b75" },
    { swatch: "#17181c", card: "#17181c", ink: "#f6f6f8", soft: "#a3a7b0" },
    { swatch: "#d9c8ff", card: "#e7dbff", ink: "#2a1650", soft: "#63508c" },
  ],
  draw: (ctx, { photo, title, date }, tone) => {
    withShadow(ctx, { opacity: 0.35, blur: 13, y: 5 }, () => {
      ctx.fillStyle = tone.card;
      ctx.fill(roundRectPath(LEFT, TOP, WIDTH, HEIGHT, 13));
    });
    drawAvatar(ctx, photo, tone.card);

    const hasBoth = title && date;
    const text = { font: "rubik", align: "left", maxWidth: 118 } as const;
    if (title) {
      writeText(ctx, title, LEFT + 45, TOP + (hasBoth ? 21.6 : 27.4), {
        ...text,
        weight: 600,
        size: 13,
        color: tone.ink,
        minSize: 9,
      });
    }
    if (date) {
      writeText(ctx, longDate(date), LEFT + 45, TOP + (hasBoth ? 34 : 27), {
        ...text,
        weight: 400,
        size: hasBoth ? 9.6 : 11.4,
        color: hasBoth ? tone.soft : tone.ink,
      });
    }
    for (let index = 0; index < 3; index++) {
      fillDisc(ctx, -LEFT - 14 - index * 5.4, AVATAR.y, 1.5, tone.ink);
    }

    drawPhoto(ctx, photo, LEFT, TOP + 45, WIDTH);
    drawIcons(ctx, tone.ink);
  },
});
