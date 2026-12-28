import { clearShadow } from "../../timeDate/stickerCanvas";
import {
  createFramePainter,
  drawPhoto,
  fillDisc,
  glossGradient,
  linearGradient,
  radialGradient,
  roundRectPath,
  white,
  withShadow,
  writeText,
  type FrameContent,
} from "../frameCanvas";
import { numericDate } from "../frameDates";

const PHOTO = { x: -76, y: -70, side: 152 };
const LENS = { x: -70, y: -116 };
const DATA_SCREEN = { x: -86, y: 108, width: 128, height: 28 };
const PAD = { x: 68, y: 122 };
/** Las tres luces: el brillo y el color de cada una. */
const LIGHTS = [
  ["#ff6a6a", "#b00016"],
  ["#ffe27a", "#d39400"],
  ["#8df2a4", "#148a3b"],
];

interface ExplorerTone {
  swatch: string;
  body: readonly string[];
  dark: string;
  lens: readonly string[];
}

const drawCase = (ctx: CanvasRenderingContext2D, tone: ExplorerTone) => {
  const body = roundRectPath(-100, -145, 200, 290, 15);
  withShadow(ctx, { opacity: 0.42, blur: 13, y: 5 }, () => {
    ctx.fillStyle = linearGradient(ctx, [-100, -145, 100, 145], tone.body);
    ctx.fill(body);
  });

  ctx.save();
  ctx.clip(body);
  // El canto: luz arriba a la izquierda y sombra abajo a la derecha.
  ctx.lineWidth = 5;
  ctx.strokeStyle = white(0.28);
  ctx.stroke(roundRectPath(-99, -144, 200, 290, 15));
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = tone.dark;
  ctx.stroke(roundRectPath(-101, -146, 200, 290, 15));
  // La bisagra de la tapa.
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = tone.dark;
  ctx.fillRect(-100, -90, 200, 2.6);
  ctx.globalAlpha = 1;
  ctx.fillStyle = white(0.3);
  ctx.fillRect(-100, -87.4, 200, 1.4);
  ctx.restore();
};

/** La lente, las luces y el altavoz. */
const drawLid = (ctx: CanvasRenderingContext2D, tone: ExplorerTone) => {
  const { x, y } = LENS;
  withShadow(ctx, { opacity: 0.4, blur: 3, y: 1.5 }, () =>
    fillDisc(ctx, x, y, 20.5, "#f5f6f8")
  );
  fillDisc(
    ctx,
    x,
    y,
    16.5,
    radialGradient(ctx, [x, y, 17], tone.lens, [x - 6, y - 7])
  );
  ctx.beginPath();
  ctx.ellipse(x - 6, y - 7.5, 5.6, 3.6, -0.7, 0, Math.PI * 2);
  ctx.fillStyle = white(0.85);
  ctx.fill();

  LIGHTS.forEach((colors, index) => {
    const lightX = -36 + index * 15;
    fillDisc(ctx, lightX, -129, 5, tone.dark);
    fillDisc(
      ctx,
      lightX,
      -129,
      4,
      radialGradient(ctx, [lightX, -129, 4.4], colors, [lightX - 1.4, -130.4])
    );
  });

  ctx.fillStyle = tone.dark;
  for (let index = 0; index < 5; index++) {
    ctx.fill(roundRectPath(56 + index * 7, -132, 3, 27, 1.5));
  }
};

/** El borde claro de la pantalla, con una esquina cortada, y la foto. */
const drawScreen = (
  ctx: CanvasRenderingContext2D,
  photo: HTMLCanvasElement
) => {
  const { x, y, side } = PHOTO;
  withShadow(ctx, { opacity: 0.35, blur: 3, y: 1.5 }, () => {
    ctx.beginPath();
    ctx.moveTo(-82, -78);
    ctx.lineTo(82, -78);
    ctx.quadraticCurveTo(88, -78, 88, -72);
    ctx.lineTo(88, 94);
    ctx.quadraticCurveTo(88, 100, 82, 100);
    ctx.lineTo(-72, 100);
    ctx.lineTo(-88, 84);
    ctx.lineTo(-88, -72);
    ctx.quadraticCurveTo(-88, -78, -82, -78);
    ctx.closePath();
    ctx.fillStyle = linearGradient(
      ctx,
      [0, -78, 0, 100],
      ["#f4f4f6", "#cfd1d8"]
    );
    ctx.fill();
  });
  ctx.fillStyle = "#17181c";
  ctx.fill(roundRectPath(x - 3, y - 3, side + 6, side + 6, 5));
  drawPhoto(ctx, photo, x, y, side, 3);
  ctx.fillStyle = glossGradient(ctx, [x, y, 40, 42], {
    from: 0.25,
    to: 0.03,
    edge: 0.45,
  });
  ctx.fill(roundRectPath(x, y, side, side, 3));

  fillDisc(ctx, -62, 92.5, 3.6, "#d8202c");
  ctx.fillStyle = "#8b8d97";
  for (let index = 0; index < 4; index++) {
    ctx.fill(roundRectPath(50, 88.3 + index * 2.6, 26, 1.2, 0.6));
  }
};

/** La pantallita verde: el título y la fecha en letras de píxeles. */
const drawData = (
  ctx: CanvasRenderingContext2D,
  { title, date }: FrameContent
) => {
  const { x, y, width, height } = DATA_SCREEN;
  const screen = roundRectPath(x, y, width, height, 3);
  ctx.fillStyle = "#1c2b20";
  ctx.fill(roundRectPath(x - 2, y - 2, width + 4, height + 4, 4));
  ctx.fillStyle = linearGradient(
    ctx,
    [0, y - 2, 0, y + height + 2],
    ["#a8e59a", "#7cc774"]
  );
  ctx.fill(screen);
  ctx.save();
  ctx.clip(screen);
  ctx.fillStyle = "rgba(20, 60, 30, 0.09)";
  for (let line = 0; line < height; line += 2) {
    ctx.fillRect(x, y + line, width, 0.8);
  }
  ctx.restore();

  const hasBoth = title && date;
  const text = { font: "pressStart2p", weight: 400, align: "left" } as const;
  if (title) {
    writeText(ctx, title.toUpperCase(), -80, hasBoth ? 121 : 126, {
      ...text,
      size: hasBoth ? 10.5 : 12,
      color: "#12331c",
      maxWidth: 116,
      minSize: 5.2,
    });
  }
  if (date) {
    writeText(ctx, numericDate(date), -80, hasBoth ? 131.5 : 126, {
      ...text,
      size: hasBoth ? 5.8 : 8,
      color: "#1d4a2a",
      maxWidth: 116,
    });
  }
};

const drawPad = (ctx: CanvasRenderingContext2D) => {
  const { x, y } = PAD;
  withShadow(ctx, { opacity: 0.45, blur: 2.5, y: 1.2 }, () => {
    const cross = roundRectPath(x - 5, y - 15, 10, 30, 2.4);
    cross.roundRect(x - 15, y - 5, 30, 10, 2.4);
    ctx.fillStyle = "#26272d";
    ctx.fill(cross);
    clearShadow(ctx);
    ctx.fillStyle = white(0.14);
    ctx.fill(roundRectPath(x - 4, y - 14, 8, 3, 1.4));
    fillDisc(ctx, x, y, 2.6, "#17181b");
  });
};

/** Explorador: una enciclopedia de bolsillo con la foto en su pantalla. */
export const explorer = createFramePainter<ExplorerTone>({
  size: { width: 200, height: 290 },
  photoSide: PHOTO.side,
  tones: [
    {
      swatch: "#dc2430",
      body: ["#f0404a", "#c5141f"],
      dark: "#8d0b14",
      lens: ["#c9f1ff", "#35a7ea", "#0d4f94"],
    },
    {
      swatch: "#2563c9",
      body: ["#3f86ee", "#1a4fae"],
      dark: "#0f2f70",
      lens: ["#fff3c4", "#ffb81f", "#a85b00"],
    },
    {
      swatch: "#f5b81c",
      body: ["#ffd04a", "#eda50c"],
      dark: "#9a6500",
      lens: ["#d5ffe5", "#2cc27a", "#0b6239"],
    },
  ],
  draw: (ctx, content, tone) => {
    drawCase(ctx, tone);
    drawLid(ctx, tone);
    drawScreen(ctx, content.photo);
    drawData(ctx, content);
    drawPad(ctx);
  },
});
