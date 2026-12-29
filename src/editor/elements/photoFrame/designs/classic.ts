import { createRandom } from "../../../engine/brushes/random";
import { textWidth } from "../../timeDate/stickerCanvas";
import {
  black,
  createFramePainter,
  drawPhoto,
  fillDisc,
  fitText,
  glossGradient,
  grainPattern,
  linearGradient,
  roundRectPath,
  white,
  withShadow,
  writeText,
  type FrameContent,
  type GradientStops,
} from "../frameCanvas";
import { longDate } from "../frameDates";

const WIDTH = 222;
const HEIGHT = 246;
/** Lo que mide de ancho la moldura. */
const RIM = 22;
/** El cartón de dentro (paspartú). */
const MAT = { x: -89, y: -101, width: 178, height: 202 };
const PHOTO_SIDE = 142;
/** El corte en bisel del paspartú alrededor de la foto. */
const BEVEL = 2.4;

interface ClassicTone {
  swatch: string;
  rim: GradientStops;
  hasWoodGrain?: boolean;
  mat: string;
  plate: readonly [string, string];
  ink: string;
}

/** Las vetas de la madera en un lado de la moldura, siempre las mismas. */
const drawWoodGrain = (
  ctx: CanvasRenderingContext2D,
  length: number,
  top: number,
  seed: number
) => {
  const random = createRandom(seed);
  ctx.lineWidth = 0.5;
  for (let index = 0; index < 26; index++) {
    const y = top + random() * RIM;
    const x = -length / 2 + random() * length * 0.7;
    const color = random() < 0.6 ? "25, 10, 2" : "190, 130, 85";
    ctx.strokeStyle = `rgba(${color}, ${0.18 + random() * 0.25})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(
      x + 20,
      y + random() * 2 - 1,
      x + 50,
      y + random() * 2 - 1,
      x + 40 + random() * 90,
      y
    );
    ctx.stroke();
  }
};

/** Los cuatro lados, cortados a inglete: su giro, lo que miden y su luz. */
const RIM_SIDES = [
  { angle: 0, length: WIDTH, distance: HEIGHT / 2, light: white(0.12) },
  { angle: Math.PI, length: WIDTH, distance: HEIGHT / 2, light: black(0.2) },
  {
    angle: -Math.PI / 2,
    length: HEIGHT,
    distance: WIDTH / 2,
    light: white(0.04),
  },
  {
    angle: Math.PI / 2,
    length: HEIGHT,
    distance: WIDTH / 2,
    light: black(0.1),
  },
];

const drawRim = (ctx: CanvasRenderingContext2D, tone: ClassicTone) => {
  withShadow(ctx, { opacity: 0.5, blur: 16, y: 7 }, () => {
    ctx.fillStyle = "#222222";
    ctx.fillRect(-WIDTH / 2, -HEIGHT / 2, WIDTH, HEIGHT);
  });
  RIM_SIDES.forEach(({ angle, length, distance, light }, index) => {
    const top = -distance;
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-length / 2, top);
    ctx.lineTo(length / 2, top);
    ctx.lineTo(length / 2 - RIM, top + RIM);
    ctx.lineTo(-length / 2 + RIM, top + RIM);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = linearGradient(ctx, [0, top, 0, top + RIM], tone.rim);
    ctx.fillRect(-length / 2, top, length, RIM);
    if (tone.hasWoodGrain) drawWoodGrain(ctx, length, top, 31 + index);
    ctx.fillStyle = light;
    ctx.fillRect(-length / 2, top, length, RIM);
    ctx.restore();
  });
};

const drawMat = (ctx: CanvasRenderingContext2D, color: string) => {
  const { x, y, width, height } = MAT;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = grainPattern(ctx, 0.04);
  ctx.fillRect(x, y, width, height);
  // La sombra de la moldura, arriba y a la izquierda.
  ctx.fillStyle = linearGradient(
    ctx,
    [0, y, 0, y + 9],
    [black(0.42), black(0)]
  );
  ctx.fillRect(x, y, width, 9);
  ctx.fillStyle = linearGradient(
    ctx,
    [x, 0, x + 6, 0],
    [black(0.28), black(0)]
  );
  ctx.fillRect(x, y, 6, height);
};

const drawFramedPhoto = (
  ctx: CanvasRenderingContext2D,
  photo: HTMLCanvasElement,
  y: number
) => {
  const x = -PHOTO_SIDE / 2;
  const [right, bottom] = [x + PHOTO_SIDE, y + PHOTO_SIDE];
  ctx.fillStyle = "#b9b2a2";
  ctx.fillRect(
    x - BEVEL,
    y - BEVEL,
    PHOTO_SIDE + 2 * BEVEL,
    PHOTO_SIDE + 2 * BEVEL
  );
  // La mitad del bisel a la que le da la luz: la de abajo a la derecha.
  ctx.fillStyle = "#fffdf7";
  ctx.beginPath();
  ctx.moveTo(x - BEVEL, bottom + BEVEL);
  ctx.lineTo(right + BEVEL, bottom + BEVEL);
  ctx.lineTo(right + BEVEL, y - BEVEL);
  ctx.lineTo(right, y);
  ctx.lineTo(right, bottom);
  ctx.lineTo(x, bottom);
  ctx.closePath();
  ctx.fill();

  drawPhoto(ctx, photo, x, y, PHOTO_SIDE);
  ctx.fillStyle = glossGradient(ctx, [MAT.x, MAT.y, 41, 49], {
    from: 0.2,
    to: 0.02,
    edge: 0.5,
  });
  ctx.fillRect(x, y, PHOTO_SIDE, PHOTO_SIDE);
};

/** La placa de metal con el título y la fecha, centrada en `centerY`. */
const drawPlate = (
  ctx: CanvasRenderingContext2D,
  { title, date }: FrameContent,
  tone: ClassicTone,
  centerY: number
) => {
  const hasBoth = title && date;
  const engraving = title
    ? fitText(
        ctx,
        title.toUpperCase(),
        { font: "cinzel", weight: 800, size: 12.5 },
        128,
        8
      )
    : null;
  const textSpan = engraving
    ? textWidth(ctx, engraving.text, engraving.style)
    : 0;
  const width = Math.min(158, Math.max(textSpan + 34, 104));
  const height = hasBoth ? 29 : 21;
  const [left, top] = [-width / 2, centerY - height / 2];
  const [light, dark] = tone.plate;

  withShadow(ctx, { opacity: 0.45, blur: 2.6, y: 1.2 }, () => {
    ctx.fillStyle = linearGradient(
      ctx,
      [left, top, left + width, top + height],
      [light, dark, light, dark]
    );
    ctx.fill(roundRectPath(left, top, width, height, 2));
  });
  ctx.strokeStyle = black(0.28);
  ctx.lineWidth = 0.6;
  ctx.stroke(
    roundRectPath(left + 1.8, top + 1.8, width - 3.6, height - 3.6, 1.2)
  );
  for (const x of [left + 7, left + width - 7]) {
    fillDisc(ctx, x, centerY, 1.7, black(0.5));
  }

  if (engraving) {
    writeText(ctx, engraving.text, 0, centerY + (hasBoth ? -0.6 : 4.4), {
      ...engraving.style,
      color: tone.ink,
    });
  }
  if (date) {
    writeText(ctx, longDate(date), 0, centerY + (hasBoth ? 9.6 : 3.2), {
      font: "cinzel",
      weight: 600,
      size: hasBoth ? 7.6 : 9.4,
      color: tone.ink,
      maxWidth: width - 24,
    });
  }
};

/** Cuadro: una moldura con paspartú y una placa grabada. Sin texto, sin placa. */
export const classic = createFramePainter<ClassicTone>({
  size: { width: WIDTH, height: HEIGHT },
  photoSide: PHOTO_SIDE,
  tones: [
    {
      swatch: "#c79a3a",
      rim: [
        [0, "#5e3f0c"],
        [0.12, "#e9c566"],
        [0.3, "#a87619"],
        [0.48, "#fff0b5"],
        [0.62, "#c2912f"],
        [0.8, "#7c5410"],
        [0.92, "#f1d27a"],
        [1, "#6a470e"],
      ],
      mat: "#f4efe2",
      plate: ["#f8e6a5", "#b98a2c"],
      ink: "#3a2705",
    },
    {
      swatch: "#6b3f22",
      rim: [
        [0, "#2c1609"],
        [0.1, "#8a5631"],
        [0.4, "#6b3c1e"],
        [0.7, "#7f4d2a"],
        [0.9, "#4a2811"],
        [1, "#241106"],
      ],
      hasWoodGrain: true,
      mat: "#efe9dc",
      plate: ["#efd88f", "#a97d2a"],
      ink: "#33220a",
    },
    {
      swatch: "#eceae6",
      rim: [
        [0, "#c9c7c2"],
        [0.1, "#ffffff"],
        [0.5, "#f1efeb"],
        [0.88, "#dcdad5"],
        [1, "#aeaca7"],
      ],
      mat: "#ffffff",
      plate: ["#e9eaec", "#a9adb3"],
      ink: "#24262a",
    },
  ],
  draw: (ctx, content, tone) => {
    const hasPlate = content.title !== "" || content.date !== null;
    const photoY = hasPlate
      ? MAT.y + 15
      : MAT.y + (MAT.height - PHOTO_SIDE) / 2;
    drawRim(ctx, tone);
    drawMat(ctx, tone.mat);
    drawFramedPhoto(ctx, content.photo, photoY);
    if (!hasPlate) return;
    const photoBottom = photoY + PHOTO_SIDE + BEVEL;
    drawPlate(ctx, content, tone, (photoBottom + MAT.y + MAT.height) / 2);
  },
});
