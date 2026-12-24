import type { Size, TimeDesign, TimeElement } from "../../model/types";
import { DIGIT_WIDTH, fillSegments } from "./sevenSegment";
import {
  ICONS,
  clearShadow,
  drawCenteredText,
  drawText,
  lineBaseline,
  mixColors,
  roundRectEdge,
  setShadow,
  strokeIcon,
  textWidth,
  type TextStyle,
} from "./stickerCanvas";
import {
  alarmHourDigits,
  digitalPeriodText,
  greetingFor,
  handAngles,
  hourText,
  isDaytime,
  minuteText,
  paddedHourText,
  periodText,
} from "./timeDateFormat";
import type { TimeMotion } from "./timeDateMotion";
import { TIME_TONES } from "./timeDateTones";

/*
 * Los 8 diseños de hora. Las medidas son las del boceto aprobado, en
 * centésimas del cuadrado de las cards del panel (`cqw` en el boceto), con el
 * origen en el centro del sticker. Cada diseño dice lo que mide (`size`) y
 * se pinta centrado en esa caja (`draw`).
 */

export interface TimePainter {
  size: (ctx: CanvasRenderingContext2D, time: TimeElement) => Size;
  draw: (
    ctx: CanvasRenderingContext2D,
    time: TimeElement,
    size: Size,
    motion: TimeMotion
  ) => void;
}

const rubik = (weight: number, size: number, spacing = 0): TextStyle => ({
  font: "rubik",
  weight,
  size,
  spacing,
});

/** Un trozo de una fila de texto: los dos puntos llevan su transparencia. */
interface RowPart {
  text: string;
  alpha?: number;
}

/** La hora con los dos puntos aparte, para que parpadeen. */
const clockParts = (
  time: TimeElement,
  hour: string,
  colonAlpha: number
): RowPart[] => [
  { text: hour },
  { text: ":", alpha: colonAlpha },
  { text: minuteText(time) },
];

const rowWidth = (
  ctx: CanvasRenderingContext2D,
  parts: RowPart[],
  style: TextStyle
) =>
  parts.reduce((width, part) => width + textWidth(ctx, part.text, style), 0) +
  (style.spacing ?? 0) * (parts.length - 1);

/** Escribe los trozos uno detrás de otro desde `x`; devuelve dónde acaba. */
const drawRow = (
  ctx: CanvasRenderingContext2D,
  parts: RowPart[],
  x: number,
  baseline: number,
  style: TextStyle
) => {
  let partX = x;
  for (const part of parts) {
    ctx.save();
    ctx.globalAlpha *= part.alpha ?? 1;
    drawText(ctx, part.text, partX, baseline, style);
    ctx.restore();
    partX += textWidth(ctx, part.text, style) + (style.spacing ?? 0);
  }
  return partX - (style.spacing ?? 0);
};

/* Grande: la hora con letra fina y «p. m.» pequeño arriba a la derecha. */

const BIG_DIGITS = rubik(300, 27, -0.02 * 27);
const BIG_PERIOD = rubik(600, 27 * 0.25, 0.02 * 27 * 0.25);
const BIG_PERIOD_GAP = 0.16 * 27;
const BIG_PERIOD_DROP = 0.2 * 27 * 0.25;

const big: TimePainter = {
  size: (ctx, time) => ({
    width:
      rowWidth(ctx, clockParts(time, hourText(time), 1), BIG_DIGITS) +
      (time.isTwelveHour
        ? BIG_PERIOD_GAP + textWidth(ctx, periodText(time.hour), BIG_PERIOD)
        : 0),
    height: BIG_DIGITS.size,
  }),
  draw: (ctx, time, size, motion) => {
    const tone = TIME_TONES.big[time.color];
    const top = -size.height / 2;
    // Respira desde el centro (el origen); su caja no cambia.
    ctx.save();
    ctx.scale(motion.breathScale, motion.breathScale);
    ctx.fillStyle = tone.ink;
    setShadow(ctx, tone.shadow, 2.4, 0.6);
    const end = drawRow(
      ctx,
      clockParts(time, hourText(time), motion.colonAlpha),
      -size.width / 2,
      lineBaseline(ctx, BIG_DIGITS, top),
      BIG_DIGITS
    );
    if (time.isTwelveHour) {
      drawText(
        ctx,
        periodText(time.hour),
        end + BIG_PERIOD_GAP,
        lineBaseline(ctx, BIG_PERIOD, top + BIG_PERIOD_DROP),
        BIG_PERIOD
      );
    }
    ctx.restore();
  },
};

/* Píldora: el icono y la hora en una cápsula (la fecha usa la misma). */

export const PILL = {
  height: 22,
  paddingLeft: 5.5,
  paddingRight: 6.5,
  icon: 11,
  iconStroke: 2.4,
  gap: 3,
} as const;

const PILL_TEXT = rubik(600, 11);
const PILL_PERIOD = rubik(500, 11 * 0.72);
/** «p. m.» va 1 unidad más cerca de la hora que el icono. */
const PILL_PERIOD_GAP = PILL.gap - 1;
const PILL_PERIOD_ALPHA = 0.75;

/** Lo que mide una píldora con un contenido de `contentWidth`. */
export const pillSize = (contentWidth: number): Size => ({
  width:
    PILL.paddingLeft + PILL.icon + PILL.gap + contentWidth + PILL.paddingRight,
  height: PILL.height,
});

/** La cápsula con su sombra y su icono; devuelve dónde empieza el contenido. */
export const drawPillShell = (
  ctx: CanvasRenderingContext2D,
  size: Size,
  tone: { bg: string; accent: string },
  icon: readonly string[]
) => {
  const left = -size.width / 2;
  const top = -size.height / 2;
  ctx.save();
  ctx.fillStyle = tone.bg;
  setShadow(ctx, "rgba(0, 0, 0, 0.22)", 5, 1.5);
  ctx.beginPath();
  ctx.roundRect(left, top, size.width, size.height, size.height / 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = tone.accent;
  strokeIcon(
    ctx,
    icon,
    left + PILL.paddingLeft,
    -PILL.icon / 2,
    PILL.icon,
    PILL.iconStroke
  );
  return left + PILL.paddingLeft + PILL.icon + PILL.gap;
};

const pillPeriodWidth = (ctx: CanvasRenderingContext2D, time: TimeElement) =>
  time.isTwelveHour
    ? PILL_PERIOD_GAP + textWidth(ctx, periodText(time.hour), PILL_PERIOD)
    : 0;

const pill: TimePainter = {
  size: (ctx, time) =>
    pillSize(
      rowWidth(ctx, clockParts(time, hourText(time), 1), PILL_TEXT) +
        pillPeriodWidth(ctx, time)
    ),
  draw: (ctx, time, size, motion) => {
    const tone = TIME_TONES.pill[time.color];
    const start = drawPillShell(ctx, size, tone, ICONS.clock);
    ctx.fillStyle = tone.ink;
    const end = drawRow(
      ctx,
      clockParts(time, hourText(time), motion.colonAlpha),
      start,
      lineBaseline(ctx, PILL_TEXT, -PILL_TEXT.size / 2),
      PILL_TEXT
    );
    if (time.isTwelveHour) {
      ctx.globalAlpha *= PILL_PERIOD_ALPHA;
      drawText(
        ctx,
        periodText(time.hour),
        end + PILL_PERIOD_GAP,
        lineBaseline(ctx, PILL_PERIOD, -PILL_PERIOD.size / 2),
        PILL_PERIOD
      );
    }
  },
};

/* Agujas: un reloj de pared, en una caja de 100 que mide 88. */

const HANDS_SCALE = 0.88;
const HANDS_FACE_RADIUS = 46;
const HANDS_RIM = 2.6;
const HANDS_SIZE = (HANDS_FACE_RADIUS + HANDS_RIM / 2) * 2 * HANDS_SCALE;
const HANDS_NUMERAL = rubik(500, 11);
const HANDS_NUMERALS: [string, number, number][] = [
  ["12", 0, -33],
  ["3", 34, 0],
  ["6", 0, 33.5],
  ["9", -34, 0],
];
/** Las marcas de las horas sin número. */
const HANDS_TICK_HOURS = [1, 2, 4, 5, 7, 8, 10, 11];

/** Una aguja girada `degrees` desde las 12, de `tail` (por detrás del centro) a `tip`. */
const strokeHand = (
  ctx: CanvasRenderingContext2D,
  degrees: number,
  tail: number,
  tip: number,
  width: number
) => {
  ctx.save();
  ctx.rotate((degrees * Math.PI) / 180);
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(0, tail);
  ctx.lineTo(0, -tip);
  ctx.stroke();
  ctx.restore();
};

const hands: TimePainter = {
  size: () => ({ width: HANDS_SIZE, height: HANDS_SIZE }),
  draw: (ctx, time, _size, motion) => {
    const tone = TIME_TONES.hands[time.color];
    const angles = handAngles(time);
    ctx.save();
    setShadow(ctx, "rgba(0, 0, 0, 0.3)", 3, 1.5);
    ctx.scale(HANDS_SCALE, HANDS_SCALE);
    ctx.beginPath();
    ctx.arc(0, 0, HANDS_FACE_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = tone.bg;
    ctx.fill();
    ctx.lineWidth = HANDS_RIM;
    ctx.strokeStyle = tone.rim;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.scale(HANDS_SCALE, HANDS_SCALE);
    ctx.lineCap = "round";
    ctx.strokeStyle = tone.ink;
    for (const hour of HANDS_TICK_HOURS)
      strokeHand(ctx, hour * 30, -35, 40.5, 2);
    ctx.fillStyle = tone.ink;
    for (const [text, x, y] of HANDS_NUMERALS) {
      const baseline = lineBaseline(
        ctx,
        HANDS_NUMERAL,
        y - HANDS_NUMERAL.size / 2
      );
      drawCenteredText(ctx, text, x, baseline, HANDS_NUMERAL);
    }
    strokeHand(ctx, angles.hour, 4, 22, 4.4);
    strokeHand(ctx, angles.minute, 6, 35, 2.8);
    ctx.strokeStyle = tone.accent;
    ctx.fillStyle = tone.accent;
    strokeHand(ctx, motion.secondAngle, 10, 38, 1.1);
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tone.bg;
    ctx.beginPath();
    ctx.arc(0, 0, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },
};

/* Volteo: dos tarjetas de un reloj de las que dan la vuelta. */

const FLIP_CARD = { width: 40, height: 46, radius: 5 } as const;
const FLIP_GAP = 2.4;
const FLIP_DOT = 2.6;
const FLIP_DOTS_APART = 6 + FLIP_DOT;
const FLIP_WIDTH = FLIP_CARD.width * 2 + FLIP_GAP * 2 + FLIP_DOT;
const FLIP_DIGITS = rubik(600, 29, -0.03 * 29);
const FLIP_PERIOD = rubik(600, 4.4, 0.03 * 4.4);
const FLIP_PERIOD_INSET = 3.4;

const drawFlipCard = (
  ctx: CanvasRenderingContext2D,
  centerX: number,
  text: string,
  tone: { bg: string; ink: string },
  period: string | null
) => {
  const left = centerX - FLIP_CARD.width / 2;
  const top = -FLIP_CARD.height / 2;
  const card = new Path2D();
  card.roundRect(
    left,
    top,
    FLIP_CARD.width,
    FLIP_CARD.height,
    FLIP_CARD.radius
  );
  ctx.save();
  ctx.fillStyle = tone.bg;
  setShadow(ctx, "rgba(0, 0, 0, 0.35)", 4, 1.5);
  ctx.fill(card);
  clearShadow(ctx);
  ctx.clip(card);
  // La mitad de arriba, un poco más clara, y la sombra de abajo por dentro.
  ctx.fillStyle = mixColors(tone.bg, "#ffffff", 0.1);
  ctx.fillRect(left, top, FLIP_CARD.width, FLIP_CARD.height / 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  ctx.fill(
    roundRectEdge(
      left,
      top,
      FLIP_CARD.width,
      FLIP_CARD.height,
      FLIP_CARD.radius,
      -0.6
    ),
    "evenodd"
  );
  ctx.fillStyle = tone.ink;
  drawCenteredText(
    ctx,
    text,
    centerX,
    lineBaseline(ctx, FLIP_DIGITS, -FLIP_DIGITS.size / 2),
    FLIP_DIGITS
  );
  if (period) {
    ctx.globalAlpha = 0.7;
    const periodTop = -top - FLIP_PERIOD_INSET - FLIP_PERIOD.size;
    drawText(
      ctx,
      period,
      left + FLIP_PERIOD_INSET,
      lineBaseline(ctx, FLIP_PERIOD, periodTop),
      FLIP_PERIOD
    );
    ctx.globalAlpha = 1;
  }
  // La raya del medio, por encima de los números.
  ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
  ctx.fillRect(left, -0.35, FLIP_CARD.width, 0.7);
  ctx.restore();
};

const flip: TimePainter = {
  size: () => ({ width: FLIP_WIDTH, height: FLIP_CARD.height }),
  draw: (ctx, time, _size, motion) => {
    const tone = TIME_TONES.flip[time.color];
    const cardCenter = FLIP_WIDTH / 2 - FLIP_CARD.width / 2;
    drawFlipCard(
      ctx,
      -cardCenter,
      hourText(time),
      tone,
      time.isTwelveHour ? periodText(time.hour) : null
    );
    drawFlipCard(ctx, cardCenter, minuteText(time), tone, null);
    ctx.save();
    ctx.globalAlpha = motion.colonAlpha;
    for (const y of [-FLIP_DOTS_APART / 2, FLIP_DOTS_APART / 2]) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.beginPath();
      ctx.arc(0, y, FLIP_DOT / 2 + 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tone.bg;
      ctx.beginPath();
      ctx.arc(0, y, FLIP_DOT / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },
};

/* Despertador: una pantalla LCD de siete segmentos. */

const ALARM = { width: 92, height: 46, radius: 9 } as const;
const ALARM_SCREEN_INSET = 5;
const ALARM_DIGIT = 24;
const ALARM_GAP = 0.12 * ALARM_DIGIT;
const ALARM_COLON_DOT = 0.09 * ALARM_DIGIT;
const ALARM_COLON_WIDTH = 0.15 * ALARM_DIGIT;
const ALARM_SKEW = Math.tan((-7 * Math.PI) / 180);
const ALARM_PERIOD = rubik(700, 4);

const drawAlarmBody = (ctx: CanvasRenderingContext2D) => {
  const { width, height, radius } = ALARM;
  const body = new Path2D();
  body.roundRect(-width / 2, -height / 2, width, height, radius);
  ctx.save();
  const gradient = ctx.createLinearGradient(0, -height / 2, 0, height / 2);
  gradient.addColorStop(0, "#2c2c2c");
  gradient.addColorStop(1, "#0d0d0d");
  ctx.fillStyle = gradient;
  setShadow(ctx, "rgba(0, 0, 0, 0.45)", 5, 2);
  ctx.fill(body);
  clearShadow(ctx);
  ctx.clip(body);
  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  ctx.fill(
    roundRectEdge(-width / 2, -height / 2, width, height, radius, 0.5),
    "evenodd"
  );
  ctx.restore();
  ctx.fillStyle = "#050505";
  ctx.beginPath();
  ctx.roundRect(
    -width / 2 + ALARM_SCREEN_INSET,
    -height / 2 + ALARM_SCREEN_INSET,
    width - 2 * ALARM_SCREEN_INSET,
    height - 2 * ALARM_SCREEN_INSET,
    4
  );
  ctx.fill();
};

const alarm: TimePainter = {
  size: () => ({ width: ALARM.width, height: ALARM.height }),
  draw: (ctx, time, _size, motion) => {
    const tone = TIME_TONES.alarm[time.color];
    drawAlarmBody(ctx);
    if (time.isTwelveHour) {
      const text = digitalPeriodText(time.hour);
      ctx.fillStyle = tone.ink;
      drawText(
        ctx,
        text,
        ALARM.width / 2 - 9 - textWidth(ctx, text, ALARM_PERIOD),
        lineBaseline(ctx, ALARM_PERIOD, -ALARM.height / 2 + 6.6),
        ALARM_PERIOD
      );
    }
    const digitWidth = DIGIT_WIDTH * ALARM_DIGIT;
    const digitsWidth = digitWidth * 4 + ALARM_COLON_WIDTH + ALARM_GAP * 4;
    const digits = [...alarmHourDigits(time), ...minuteText(time)];
    const digitX = (index: number) =>
      -digitsWidth / 2 +
      index * (digitWidth + ALARM_GAP) +
      (index >= 2 ? ALARM_COLON_WIDTH + ALARM_GAP : 0);
    const top = -ALARM_DIGIT / 2;
    ctx.save();
    ctx.transform(1, 0, ALARM_SKEW, 1, 0, 0);
    ctx.fillStyle = tone.ghost;
    digits.forEach((digit, index) =>
      fillSegments(ctx, digit, digitX(index), top, ALARM_DIGIT, false)
    );
    ctx.fillStyle = tone.ink;
    setShadow(ctx, tone.ink, 0.05 * ALARM_DIGIT);
    digits.forEach((digit, index) =>
      fillSegments(ctx, digit, digitX(index), top, ALARM_DIGIT, true)
    );
    ctx.globalAlpha = motion.colonAlpha;
    const colonX = digitX(1) + digitWidth + ALARM_GAP + 0.03 * ALARM_DIGIT;
    const colonHeight = ALARM_COLON_DOT * 2 + 0.26 * ALARM_DIGIT;
    for (const y of [-colonHeight / 2, colonHeight / 2 - ALARM_COLON_DOT]) {
      ctx.fillRect(colonX, y, ALARM_COLON_DOT, ALARM_COLON_DOT);
    }
    ctx.restore();
  },
};

/* Neón: la hora en un tubo de neón que brilla. */

const NEON_TEXT: TextStyle = { font: "comfortaa", weight: 700, size: 23 };
const NEON_PERIOD: TextStyle = { ...NEON_TEXT, size: 23 * 0.32 };
const NEON_GAP = 2;
/** El brillo: [color (el del tubo si es null), desenfoque]. */
const NEON_GLOWS: [string | null, number][] = [
  ["#ffffff", 0.6],
  [null, 2],
  [null, 5],
  [null, 10],
  [null, 16],
];
/** El tubo apagado: el vidrio pálido, del color del neón y sin brillo. */
const NEON_UNLIT_WHITENESS = 0.5;
const NEON_UNLIT_ALPHA = 0.55;

const neonClock = (time: TimeElement) =>
  `${hourText(time)}:${minuteText(time)}`;

const neon: TimePainter = {
  size: (ctx, time) => ({
    width:
      textWidth(ctx, neonClock(time), NEON_TEXT) +
      (time.isTwelveHour
        ? NEON_GAP + textWidth(ctx, periodText(time.hour), NEON_PERIOD)
        : 0),
    height: NEON_TEXT.size,
  }),
  draw: (ctx, time, size, motion) => {
    const glow = TIME_TONES.neon[time.color].glow;
    const clock = neonClock(time);
    const left = -size.width / 2;
    const baseline = lineBaseline(ctx, NEON_TEXT, -NEON_TEXT.size / 2);
    const periodX = left + textWidth(ctx, clock, NEON_TEXT) + NEON_GAP;
    const drawClock = () => {
      drawText(ctx, clock, left, baseline, NEON_TEXT);
      if (time.isTwelveHour) {
        drawText(ctx, periodText(time.hour), periodX, baseline, NEON_PERIOD);
      }
    };
    // Al parpadear, el tubo se apaga de golpe: sin brillo, solo el vidrio.
    // Con transparencia en cada capa de brillo no se notaba: las 5 capas
    // juntas seguían casi igual de brillantes.
    if (!motion.isNeonLit) {
      ctx.globalAlpha = NEON_UNLIT_ALPHA;
      ctx.fillStyle = mixColors(glow, "#ffffff", NEON_UNLIT_WHITENESS);
      drawClock();
      return;
    }
    ctx.fillStyle = "#ffffff";
    for (const [color, blur] of NEON_GLOWS) {
      setShadow(ctx, color ?? glow, blur);
      drawClock();
    }
  },
};

/* Tarjeta: un widget con el sol o la luna, la hora y un saludo. */

const CARD = { width: 92, height: 78, radius: 14, padding: 7 } as const;
const CARD_ICON = 16;
const CARD_TIME = rubik(600, 21, -0.03 * 21);
const CARD_PERIOD = rubik(500, 21 * 0.3);
const CARD_PERIOD_GAP = 1.4;
const CARD_GREETING = rubik(500, 6);
const CARD_GREETING_GAP = 2;

const drawCardIcon = (
  ctx: CanvasRenderingContext2D,
  time: TimeElement,
  motion: TimeMotion,
  accent: string
) => {
  const x = -CARD.width / 2 + CARD.padding;
  const y = -CARD.height / 2 + CARD.padding;
  ctx.save();
  ctx.strokeStyle = accent;
  if (isDaytime(time.hour)) {
    ctx.translate(x + CARD_ICON / 2, y + CARD_ICON / 2);
    ctx.rotate((motion.sunAngle * Math.PI) / 180);
    strokeIcon(ctx, ICONS.sun, -CARD_ICON / 2, -CARD_ICON / 2, CARD_ICON, 2);
  } else {
    // Se mece desde su centro mientras se apaga y vuelve.
    ctx.translate(x + CARD_ICON / 2, y + CARD_ICON / 2);
    ctx.rotate((motion.moonAngle * Math.PI) / 180);
    ctx.globalAlpha = motion.moonAlpha;
    strokeIcon(ctx, ICONS.moon, -CARD_ICON / 2, -CARD_ICON / 2, CARD_ICON, 2);
  }
  ctx.restore();
};

const card: TimePainter = {
  size: () => ({ width: CARD.width, height: CARD.height }),
  draw: (ctx, time, _size, motion) => {
    const tone = TIME_TONES.card[time.color];
    const left = -CARD.width / 2;
    ctx.save();
    ctx.fillStyle = tone.bg;
    setShadow(ctx, "rgba(0, 0, 0, 0.3)", 6, 2);
    ctx.beginPath();
    ctx.roundRect(left, -CARD.height / 2, CARD.width, CARD.height, CARD.radius);
    ctx.fill();
    ctx.restore();
    drawCardIcon(ctx, time, motion, tone.accent);

    const textLeft = left + CARD.padding;
    const greetingTop = CARD.height / 2 - CARD.padding - CARD_GREETING.size;
    const timeTop = greetingTop - CARD_GREETING_GAP - CARD_TIME.size;
    const baseline = lineBaseline(ctx, CARD_TIME, timeTop);
    ctx.fillStyle = tone.ink;
    const clockEnd = drawRow(
      ctx,
      clockParts(time, hourText(time), motion.colonAlpha),
      textLeft,
      baseline,
      CARD_TIME
    );
    ctx.fillStyle = tone.sub;
    if (time.isTwelveHour) {
      drawText(
        ctx,
        periodText(time.hour),
        clockEnd + CARD_PERIOD_GAP,
        baseline,
        CARD_PERIOD
      );
    }
    drawText(
      ctx,
      greetingFor(time.hour),
      textLeft,
      lineBaseline(ctx, CARD_GREETING, greetingTop),
      CARD_GREETING
    );
  },
};

/* Píxel: la hora de un videojuego antiguo, con su sombra dura. */

const PIXEL_TEXT: TextStyle = { font: "pressStart2p", weight: 400, size: 15 };
const PIXEL_PERIOD: TextStyle = { ...PIXEL_TEXT, size: 5 };
const PIXEL_GAP = 3.4;
const PIXEL_SHADOW = 1.2;

/** Escribe con la sombra dura del boceto: el mismo texto movido abajo a la derecha. */
const drawWithHardShadow = (
  ctx: CanvasRenderingContext2D,
  shadow: string,
  ink: string,
  draw: () => void
) => {
  ctx.save();
  ctx.translate(PIXEL_SHADOW, PIXEL_SHADOW);
  ctx.fillStyle = shadow;
  draw();
  ctx.restore();
  ctx.fillStyle = ink;
  draw();
};

const pixel: TimePainter = {
  size: (ctx, time) => ({
    width: rowWidth(ctx, clockParts(time, paddedHourText(time), 1), PIXEL_TEXT),
    height:
      PIXEL_TEXT.size + (time.isTwelveHour ? PIXEL_GAP + PIXEL_PERIOD.size : 0),
  }),
  draw: (ctx, time, size, motion) => {
    const tone = TIME_TONES.pixel[time.color];
    const top = -size.height / 2;
    const parts = clockParts(time, paddedHourText(time), motion.colonAlpha);
    const baseline = lineBaseline(ctx, PIXEL_TEXT, top);
    drawWithHardShadow(ctx, tone.shadow, tone.ink, () =>
      drawRow(ctx, parts, -size.width / 2, baseline, PIXEL_TEXT)
    );
    if (time.isTwelveHour) {
      const periodBaseline = lineBaseline(
        ctx,
        PIXEL_PERIOD,
        top + PIXEL_TEXT.size + PIXEL_GAP
      );
      drawWithHardShadow(ctx, tone.shadow, tone.ink, () =>
        drawCenteredText(
          ctx,
          digitalPeriodText(time.hour),
          0,
          periodBaseline,
          PIXEL_PERIOD
        )
      );
    }
  },
};

export const TIME_PAINTERS: Record<TimeDesign, TimePainter> = {
  big,
  pill,
  hands,
  flip,
  alarm,
  neon,
  card,
  pixel,
};
