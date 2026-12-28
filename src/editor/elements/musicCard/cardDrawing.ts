/*
 * Piezas comunes para pintar la tarjeta de la canción en un canvas 2D. Todo
 * va en unidades de tarjeta, con el origen en su esquina (quien pinta pone
 * antes la escala): así sirve igual para el lienzo y para la exportación.
 * Las medidas son las de los bocetos aprobados.
 */
import type { MusicCardTone } from "../../model/types";
import { getFont } from "../fonts";
import { SLIDE_GAP, slideOffset, type CardClip } from "./musicCardMotion";
import type { CoverColors, MusicCardPalette } from "./musicCardPalette";

/** La carátula lista para pintar (ver `loadMusicCardCover`). */
export interface CardCover {
  image: CanvasImageSource;
  /** La carátula muy reducida: ampliada, parece desenfocada. */
  blurred: CanvasImageSource;
  width: number;
  height: number;
  colors: CoverColors;
}

/** Lo que pinta una tarjeta en un momento. */
export interface MusicCardFrame {
  title: string;
  artist: string | null;
  /** null: el archivo no trae carátula (o no se pudo abrir). */
  cover: CardCover | null;
  tone: MusicCardTone;
  palette: MusicCardPalette;
  clip: CardClip;
  /** El segundo del trozo que se pinta, desde su inicio. */
  seconds: number;
}

/**
 * Pinta un estilo de la tarjeta. Devuelve true si algún texto se desliza
 * (no cabe): entonces ese fotograma depende del tiempo aunque el estilo no
 * se mueva.
 */
export type DrawCardStyle = (
  context: CanvasRenderingContext2D,
  frame: MusicCardFrame
) => boolean;

const CARD_FAMILY = getFont("rubik").family;
const TAPE_FAMILY = getFont("kalam").family;
const INSTANT_FAMILY = getFont("caveat").family;

/** Las fuentes y los pesos que usa la tarjeta (ver `ensureMusicCardFonts`). */
export const MUSIC_CARD_FONTS = [
  { id: "rubik", weight: 400 },
  { id: "rubik", weight: 600 },
  { id: "kalam", weight: 400 },
  { id: "kalam", weight: 700 },
  { id: "caveat", weight: 600 },
] as const;

/** El texto de la tarjeta (Rubik) con ese peso y tamaño. */
export const cardFont = (weight: number, size: number) =>
  `${weight} ${size}px ${CARD_FAMILY}`;

/** El texto escrito a mano del Casete (Kalam). */
export const tapeFont = (weight: number, size: number) =>
  `${weight} ${size}px ${TAPE_FAMILY}`;

/** El texto escrito a mano de la Polaroid (Caveat). */
export const instantFont = (size: number) => `600 ${size}px ${INSTANT_FAMILY}`;

/** Un rectángulo con las esquinas redondeadas, como trazado nuevo. */
export const roundedRect = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) => {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
};

/** Un círculo, como trazado nuevo. */
export const circle = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number
) => {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
};

/** Una sombra como la `box-shadow` de CSS: hacia abajo, con desenfoque. */
export interface CardShadow {
  offsetY: number;
  blur: number;
  opacity: number;
}

/**
 * Pinta con sombra. La sombra del canvas no sigue la escala del contexto (va
 * en píxeles del canvas): se escala a mano, para que mida lo mismo a
 * cualquier resolución.
 */
export const withShadow = (
  context: CanvasRenderingContext2D,
  shadow: CardShadow,
  draw: () => void
) => {
  const { a, b } = context.getTransform();
  const scale = Math.hypot(a, b);
  context.save();
  context.shadowColor = `rgba(0, 0, 0, ${shadow.opacity})`;
  context.shadowBlur = shadow.blur * scale;
  context.shadowOffsetY = shadow.offsetY * scale;
  draw();
  context.restore();
};

/** La nota musical de lucide (`Music`), en una caja de 24. */
const drawMusicNote = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) => {
  context.save();
  context.translate(x, y);
  context.scale(size / 24, size / 24);
  context.strokeStyle = color;
  context.lineWidth = 1.8;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(9, 18);
  context.lineTo(9, 5);
  context.lineTo(21, 3);
  context.lineTo(21, 16);
  context.stroke();
  circle(context, 6, 18, 3);
  context.stroke();
  circle(context, 18, 16, 3);
  context.stroke();
  context.restore();
};

/**
 * La carátula recortada para llenar la caja sin deformarla, dentro del
 * recorte ya puesto. Sin carátula, un gris con una nota musical.
 */
const fillCover = (
  context: CanvasRenderingContext2D,
  cover: CardCover | null,
  x: number,
  y: number,
  size: number
) => {
  if (cover) {
    const scale = Math.max(size / cover.width, size / cover.height);
    const drawnWidth = cover.width * scale;
    const drawnHeight = cover.height * scale;
    context.drawImage(
      cover.image,
      x + (size - drawnWidth) / 2,
      y + (size - drawnHeight) / 2,
      drawnWidth,
      drawnHeight
    );
    return;
  }
  const gradient = context.createLinearGradient(x, y, x + size, y + size);
  gradient.addColorStop(0, "#4a4a4a");
  gradient.addColorStop(1, "#2b2b2b");
  context.fillStyle = gradient;
  context.fillRect(x, y, size, size);
  const note = size * 0.42;
  drawMusicNote(
    context,
    x + (size - note) / 2,
    y + (size - note) / 2,
    note,
    "#a8a8a8"
  );
};

/** La carátula, cuadrada, con las esquinas redondeadas o en un círculo. */
export const drawCover = (
  context: CanvasRenderingContext2D,
  cover: CardCover | null,
  box: { x: number; y: number; size: number; radius: number | "circle" }
) => {
  const { x, y, size, radius } = box;
  context.save();
  if (radius === "circle")
    circle(context, x + size / 2, y + size / 2, size / 2);
  else roundedRect(context, x, y, size, size, radius);
  context.clip();
  fillCover(context, cover, x, y, size);
  context.restore();
};

/** La carátula ampliada desde muy pequeña: un fondo desenfocado. */
export const drawBlurredCover = (
  context: CanvasRenderingContext2D,
  cover: CardCover,
  x: number,
  y: number,
  width: number,
  height: number
) => {
  context.save();
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(cover.blurred, x, y, width, height);
  context.restore();
};

/** Lo que la fuente reserva sobre y bajo la línea base, si el navegador no lo da. */
const FALLBACK_ASCENT = 0.93;
const FALLBACK_DESCENT = 0.25;

/**
 * Dónde va la línea base para que el texto quede centrado en `centerY`, como
 * en una línea de CSS: según lo que la fuente reserva arriba y abajo.
 */
const baselineFor = (
  metrics: TextMetrics,
  fontSize: number,
  centerY: number
) => {
  const ascent = metrics.fontBoundingBoxAscent ?? FALLBACK_ASCENT * fontSize;
  const descent = metrics.fontBoundingBoxDescent ?? FALLBACK_DESCENT * fontSize;
  return centerY + (ascent - descent) / 2;
};

/** Lo que puede subir o bajar una letra desde su línea base, en unidades de tarjeta. */
const TEXT_REACH = 40;

/** Un tipo de letra: la `font` de CSS, su tamaño y su color. */
export interface TextStyle {
  font: string;
  size: number;
  color: string;
}

export interface TextBox {
  /** Dónde empieza la caja, y su ancho. */
  x: number;
  width: number;
  /** El centro de la línea, como en el boceto. */
  centerY: number;
  align: "left" | "center" | "right";
  /**
   * El segundo del trozo, para deslizar un texto que no cabe. Sin él (los
   * tiempos), el texto nunca se desliza.
   */
  seconds?: number;
}

/**
 * Pinta una línea de texto en su caja. Si no cabe, se desliza de lado (ver
 * `slideOffset`), recortada a la caja. Devuelve true si se desliza.
 */
export const drawCardText = (
  context: CanvasRenderingContext2D,
  text: string,
  style: TextStyle,
  box: TextBox
) => {
  context.save();
  context.font = style.font;
  context.fillStyle = style.color;
  context.textBaseline = "alphabetic";
  const metrics = context.measureText(text);
  const y = baselineFor(metrics, style.size, box.centerY);
  const { seconds } = box;
  const isSliding = seconds !== undefined && metrics.width > box.width;
  if (isSliding) {
    // Recortado por los lados, con sitio arriba y abajo para los acentos y
    // las letras que bajan.
    context.beginPath();
    context.rect(box.x, y - TEXT_REACH, box.width, TEXT_REACH * 2);
    context.clip();
    context.textAlign = "left";
    const offset = slideOffset(metrics.width, box.width, seconds);
    context.fillText(text, box.x - offset, y);
    context.fillText(text, box.x - offset + metrics.width + SLIDE_GAP, y);
  } else {
    context.textAlign = box.align;
    const x =
      box.align === "left"
        ? box.x
        : box.align === "center"
          ? box.x + box.width / 2
          : box.x + box.width;
    context.fillText(text, x, y);
  }
  context.restore();
  return isSliding;
};

/** El ancho de un texto con esa fuente. */
export const measureCardText = (
  context: CanvasRenderingContext2D,
  text: string,
  font: string
) => {
  context.save();
  context.font = font;
  const { width } = context.measureText(text);
  context.restore();
  return width;
};

/** El título y el artista de un estilo: su letra y el centro de cada línea. */
export interface TitleLayout {
  title: TextStyle;
  artist: TextStyle;
  titleY: number;
  artistY: number;
  /** El centro del título cuando no hay artista. */
  titleAloneY: number;
}

/**
 * El título y, debajo, el artista (si hay), en la misma caja. Devuelve true
 * si alguno se desliza.
 */
export const drawTitleLines = (
  context: CanvasRenderingContext2D,
  frame: Pick<MusicCardFrame, "title" | "artist" | "seconds">,
  box: Pick<TextBox, "x" | "width" | "align">,
  layout: TitleLayout
) => {
  const { title, artist, seconds } = frame;
  const isTitleSliding = drawCardText(context, title, layout.title, {
    ...box,
    seconds,
    centerY: artist ? layout.titleY : layout.titleAloneY,
  });
  if (!artist) return isTitleSliding;
  const isArtistSliding = drawCardText(context, artist, layout.artist, {
    ...box,
    seconds,
    centerY: layout.artistY,
  });
  return isTitleSliding || isArtistSliding;
};

/** Una barra con las puntas redondas. */
export const drawBar = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius = width / 2
) => {
  roundedRect(context, x, y, width, height, radius);
  context.fill();
};
