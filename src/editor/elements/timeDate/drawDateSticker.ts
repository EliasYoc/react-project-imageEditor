import type { DateDesign, DateElement, Size } from "../../model/types";
import { drawPillShell, pillSize } from "./drawTimeSticker";
import { inkPattern } from "./inkTexture";
import { DIGIT_WIDTH, fillSegments } from "./sevenSegment";
import {
  ICONS,
  TEXT_SCALE,
  clearShadow,
  drawCenteredText,
  drawText,
  lineBaseline,
  mixColors,
  setShadow,
  textWidth,
  withAlpha,
  type TextStyle,
} from "./stickerCanvas";
import {
  WEEKDAY_LETTERS,
  capitalize,
  dateOf,
  monthGrid,
  monthName,
  monthShortName,
  padTwo,
  pillDateText,
  upperCase,
  weekDays,
  weekdayName,
  weekdayShortName,
} from "./timeDateFormat";
import { DATE_TONES } from "./timeDateTones";

/*
 * Los 8 diseños de fecha, con las medidas del boceto aprobado (como los de
 * hora, ver `drawTimeSticker`). Las fechas no se mueven.
 */

export interface DatePainter {
  size: (ctx: CanvasRenderingContext2D, date: DateElement) => Size;
  draw: (ctx: CanvasRenderingContext2D, date: DateElement, size: Size) => void;
}

const rubik = (weight: number, size: number, spacing = 0): TextStyle => ({
  font: "rubik",
  weight,
  size,
  spacing,
});

/** Una caja redondeada con su sombra. */
const fillCard = (
  ctx: CanvasRenderingContext2D,
  size: Size,
  radius: number,
  color: string,
  shadow: string
) => {
  ctx.save();
  ctx.fillStyle = color;
  setShadow(ctx, shadow, 6, 2);
  ctx.beginPath();
  ctx.roundRect(
    -size.width / 2,
    -size.height / 2,
    size.width,
    size.height,
    radius
  );
  ctx.fill();
  ctx.restore();
};

/** Escribe `text` centrado en `centerX`, en una caja de línea que empieza en `lineTop`. */
const drawCenteredLine = (
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  lineTop: number,
  style: TextStyle,
  lineHeight = style.size
) =>
  drawCenteredText(
    ctx,
    text,
    centerX,
    lineBaseline(ctx, style, lineTop, lineHeight),
    style
  );

/* Calendario: la hoja de un calendario de mesa. */

const CALENDAR = { width: 70, height: 80, radius: 8 } as const;
const CALENDAR_HEADER = 22;
const CALENDAR_HEADER_PADDING = 2;
const CALENDAR_MONTH = rubik(700, 7, 0.14 * 7);
const CALENDAR_DAY = rubik(700, 32, -0.04 * 32);
const CALENDAR_WEEKDAY = rubik(500, 7);
const CALENDAR_RING = { width: 3.6, height: 7, top: 2.4, inset: 18 } as const;

const calendar: DatePainter = {
  size: () => ({ width: CALENDAR.width, height: CALENDAR.height }),
  draw: (ctx, date, size) => {
    const { accent } = DATE_TONES.calendar[date.color];
    const top = -size.height / 2;
    const left = -size.width / 2;
    fillCard(ctx, size, CALENDAR.radius, "#ffffff", "rgba(0, 0, 0, 0.3)");
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(left, top, size.width, size.height, CALENDAR.radius);
    ctx.clip();
    ctx.fillStyle = accent;
    ctx.fillRect(left, top, size.width, CALENDAR_HEADER);
    ctx.restore();

    const headerMiddle = top + (CALENDAR_HEADER + CALENDAR_HEADER_PADDING) / 2;
    ctx.fillStyle = "#ffffff";
    drawCenteredLine(
      ctx,
      upperCase(monthName(dateOf(date))),
      0,
      headerMiddle - CALENDAR_MONTH.size / 2,
      CALENDAR_MONTH
    );
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    for (const x of [
      left + CALENDAR_RING.inset,
      -left - CALENDAR_RING.inset - CALENDAR_RING.width,
    ]) {
      ctx.beginPath();
      ctx.roundRect(
        x,
        top + CALENDAR_RING.top,
        CALENDAR_RING.width,
        CALENDAR_RING.height,
        CALENDAR_RING.width / 2
      );
      ctx.fill();
    }
    const dayTop = top + CALENDAR_HEADER + 5;
    ctx.fillStyle = "#1b1b1b";
    drawCenteredLine(ctx, String(date.day), 0, dayTop, CALENDAR_DAY);
    ctx.fillStyle = "#6b6b6b";
    drawCenteredLine(
      ctx,
      weekdayName(dateOf(date)),
      0,
      dayTop + CALENDAR_DAY.size + 2,
      CALENDAR_WEEKDAY
    );
  },
};

/* Mes: la cuadrícula del mes, empezando en lunes, con el día marcado. */

const MONTH = { width: 90, radius: 10, padding: 6, paddingBottom: 5 } as const;
const MONTH_TITLE = rubik(600, 7.2);
const MONTH_YEAR = rubik(600, 7.2 * 0.8);
const MONTH_TITLE_GAP = 3;
const MONTH_LETTER = rubik(600, 4);
const MONTH_LETTER_ROW = 4 + 1;
const MONTH_DAY = rubik(500, 4.8);
const MONTH_TODAY = rubik(700, 4.8);
const MONTH_CELL = 8.4;
const MONTH_ROW_GAP = 1;

const monthHeight = (rows: number) =>
  MONTH.padding +
  MONTH_TITLE.size +
  MONTH_TITLE_GAP +
  MONTH_LETTER_ROW +
  rows * (MONTH_ROW_GAP + MONTH_CELL) +
  MONTH.paddingBottom;

const month: DatePainter = {
  size: (_ctx, date) => ({
    width: MONTH.width,
    height: monthHeight(monthGrid(date).rows),
  }),
  draw: (ctx, date, size) => {
    const tone = DATE_TONES.month[date.color];
    const top = -size.height / 2;
    const left = -size.width / 2 + MONTH.padding;
    const innerWidth = size.width - 2 * MONTH.padding;
    fillCard(ctx, size, MONTH.radius, tone.bg, "rgba(0, 0, 0, 0.28)");

    const titleTop = top + MONTH.padding;
    const titleBaseline = lineBaseline(ctx, MONTH_TITLE, titleTop);
    ctx.fillStyle = tone.accent;
    drawText(
      ctx,
      capitalize(monthName(dateOf(date))),
      left,
      titleBaseline,
      MONTH_TITLE
    );
    const year = String(date.year);
    ctx.fillStyle = tone.sub;
    drawText(
      ctx,
      year,
      -left - textWidth(ctx, year, MONTH_YEAR),
      titleBaseline,
      MONTH_YEAR
    );

    const column = innerWidth / 7;
    const columnCenter = (index: number) => left + (index + 0.5) * column;
    const gridTop = titleTop + MONTH_TITLE.size + MONTH_TITLE_GAP;
    WEEKDAY_LETTERS.forEach((letter, index) =>
      drawCenteredLine(ctx, letter, columnCenter(index), gridTop, MONTH_LETTER)
    );
    const { leadingBlanks, daysInMonth } = monthGrid(date);
    for (let day = 1; day <= daysInMonth; day++) {
      const cell = leadingBlanks + day - 1;
      const x = columnCenter(cell % 7);
      const rowTop =
        gridTop +
        MONTH_LETTER_ROW +
        MONTH_ROW_GAP +
        Math.floor(cell / 7) * (MONTH_CELL + MONTH_ROW_GAP);
      const isToday = day === date.day;
      if (isToday) {
        ctx.fillStyle = tone.accent;
        ctx.beginPath();
        ctx.arc(x, rowTop + MONTH_CELL / 2, MONTH_CELL / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = isToday ? "#ffffff" : tone.ink;
      drawCenteredLine(
        ctx,
        String(day),
        x,
        rowTop,
        isToday ? MONTH_TODAY : MONTH_DAY,
        MONTH_CELL
      );
    }
  },
};

/* Semana: la semana de lunes a domingo, con el día marcado. */

const WEEK = { width: 94, radius: 9, paddingY: 5, paddingX: 4 } as const;
const WEEK_TITLE = rubik(600, 6.2);
const WEEK_YEAR = rubik(500, 6.2);
const WEEK_TITLE_INSET = 2;
const WEEK_TITLE_GAP = 3.5;
const WEEK_LETTER = rubik(600, 4.2);
const WEEK_LETTER_GAP = 2;
const WEEK_CIRCLE = 10.5;
const WEEK_DAY = rubik(600, 5.6);
const WEEK_HEIGHT =
  WEEK.paddingY * 2 +
  WEEK_TITLE.size +
  WEEK_TITLE_GAP +
  WEEK_LETTER.size +
  WEEK_LETTER_GAP +
  WEEK_CIRCLE;

const week: DatePainter = {
  size: () => ({ width: WEEK.width, height: WEEK_HEIGHT }),
  draw: (ctx, date, size) => {
    const tone = DATE_TONES.week[date.color];
    const top = -size.height / 2;
    const left = -size.width / 2 + WEEK.paddingX;
    fillCard(ctx, size, WEEK.radius, tone.bg, "rgba(0, 0, 0, 0.28)");

    const titleTop = top + WEEK.paddingY;
    const titleBaseline = lineBaseline(ctx, WEEK_TITLE, titleTop);
    const title = `${capitalize(monthName(dateOf(date)))} `;
    ctx.fillStyle = tone.ink;
    drawText(ctx, title, left + WEEK_TITLE_INSET, titleBaseline, WEEK_TITLE);
    ctx.fillStyle = tone.sub;
    drawText(
      ctx,
      String(date.year),
      left + WEEK_TITLE_INSET + textWidth(ctx, title, WEEK_TITLE),
      titleBaseline,
      WEEK_YEAR
    );

    const column = (size.width - 2 * WEEK.paddingX) / 7;
    const letterTop = titleTop + WEEK_TITLE.size + WEEK_TITLE_GAP;
    const circleTop = letterTop + WEEK_LETTER.size + WEEK_LETTER_GAP;
    const { days, todayIndex } = weekDays(date);
    days.forEach((day, index) => {
      const x = left + (index + 0.5) * column;
      const isToday = index === todayIndex;
      ctx.fillStyle = isToday ? tone.accent : tone.sub;
      drawCenteredLine(ctx, WEEKDAY_LETTERS[index], x, letterTop, WEEK_LETTER);
      if (isToday) {
        ctx.beginPath();
        ctx.arc(
          x,
          circleTop + WEEK_CIRCLE / 2,
          WEEK_CIRCLE / 2,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = isToday ? "#ffffff" : tone.ink;
      drawCenteredLine(ctx, String(day), x, circleTop, WEEK_DAY, WEEK_CIRCLE);
    });
  },
};

/* Sello: un matasellos de correos con la tinta gastada. Caja de 130 × 100. */

const STAMP_SCALE = 100 / 130;
const STAMP_SIZE: Size = { width: 100, height: 100 * STAMP_SCALE };
const STAMP_RING: TextStyle = { font: "rubik", weight: 700, size: 8 };
const STAMP_RING_RADIUS = 34.1;
/** El largo del texto del anillo (`textLength` del boceto), algo menos que la vuelta entera. */
const STAMP_RING_LENGTH = 209.5;
/**
 * El anillo lleva la tinta menos gastada que lo demás: sus líneas son tan
 * finas como los huecos del ruido, y con la misma tinta no se leía.
 */
const STAMP_RING_EXTRA_OPACITY = 0.4;
const STAMP_DAY: TextStyle = { font: "rubik", weight: 700, size: 24 };
const STAMP_MONTH: TextStyle = {
  font: "rubik",
  weight: 700,
  size: 9,
  spacing: 1.5,
};
const STAMP_TILT = (-9 * Math.PI) / 180;
/** Cada píxel del ruido de la tinta mide un cuarto de unidad de la caja del sello. */
const STAMP_INK_PIXEL = 0.25;

const stampRingText = (date: DateElement) =>
  upperCase(
    `${weekdayName(dateOf(date))} • ${date.day} de ${monthName(dateOf(date))} • ${date.year} • `
  );

/**
 * Escribe el anillo letra a letra sobre el círculo, desde la izquierda y en
 * el sentido del reloj, de pie hacia fuera, repartido en `STAMP_RING_LENGTH`.
 */
const drawStampRing = (ctx: CanvasRenderingContext2D, text: string) => {
  const letters = [...text];
  const widths = letters.map((letter) => textWidth(ctx, letter, STAMP_RING));
  const extra =
    (STAMP_RING_LENGTH - widths.reduce((sum, width) => sum + width, 0)) /
    letters.length;
  let along = 0;
  letters.forEach((letter, index) => {
    const angle = Math.PI + (along + widths[index] / 2) / STAMP_RING_RADIUS;
    ctx.save();
    ctx.translate(
      50 + STAMP_RING_RADIUS * Math.cos(angle),
      50 + STAMP_RING_RADIUS * Math.sin(angle)
    );
    ctx.rotate(angle + Math.PI / 2);
    drawText(ctx, letter, -widths[index] / 2, 0, STAMP_RING);
    ctx.restore();
    along += widths[index] + extra;
  });
};

const STAMP_WAVES = [37, 50, 63];

const stamp: DatePainter = {
  size: () => STAMP_SIZE,
  draw: (ctx, date) => {
    const { accent } = DATE_TONES.stamp[date.color];
    ctx.scale(STAMP_SCALE, STAMP_SCALE);
    ctx.translate(-65, -50);
    ctx.translate(60, 50);
    ctx.rotate(STAMP_TILT);
    ctx.translate(-60, -50);
    ctx.strokeStyle = inkPattern(ctx, accent, STAMP_INK_PIXEL);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(50, 50, 45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(50, 50, 29, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    for (const y of STAMP_WAVES) {
      ctx.beginPath();
      ctx.moveTo(98, y);
      ctx.quadraticCurveTo(103, y - 5, 108, y);
      ctx.quadraticCurveTo(113, y + 5, 118, y);
      ctx.quadraticCurveTo(123, y - 5, 128, y);
      ctx.stroke();
    }
    // Los textos se escriben 10 veces más pequeños (`TEXT_SCALE`): el ruido,
    // 10 veces más grande, para que sea el mismo.
    const textInkPixel = STAMP_INK_PIXEL * TEXT_SCALE;
    ctx.fillStyle = inkPattern(
      ctx,
      accent,
      textInkPixel,
      STAMP_RING_EXTRA_OPACITY
    );
    drawStampRing(ctx, stampRingText(date));
    ctx.fillStyle = inkPattern(ctx, accent, textInkPixel);
    drawCenteredLine(
      ctx,
      String(date.day),
      50,
      46 - STAMP_DAY.size / 2,
      STAMP_DAY
    );
    drawCenteredLine(
      ctx,
      upperCase(monthShortName(dateOf(date))),
      50,
      63 - STAMP_MONTH.size / 2,
      STAMP_MONTH
    );
  },
};

/* Cámara: la fecha naranja de las fotos de carrete, «DD MM 'AA». */

const FILM_DIGIT = 18;
const FILM_ITEM_GAP = 0.1 * FILM_DIGIT;
const FILM_GROUP_GAP = 0.2 * FILM_DIGIT;
const FILM_APOSTROPHE = { width: 0.08, height: 0.26, margin: 0.04 } as const;
const FILM_SKEW = Math.tan((-6 * Math.PI) / 180);
const FILM_APOSTROPHE_SKEW = Math.tan((-12 * Math.PI) / 180);

/** Lo que se ve, en orden: dígitos, huecos entre grupos y el apóstrofo del año. */
type FilmItem = { digit: string } | "gap" | "apostrophe";

const filmItems = (date: DateElement): FilmItem[] => {
  const digits = (text: string) => [...text].map((digit) => ({ digit }));
  return [
    ...digits(padTwo(date.day)),
    "gap",
    ...digits(padTwo(date.month)),
    "gap",
    "apostrophe",
    ...digits(padTwo(date.year % 100)),
  ];
};

const filmItemWidth = (item: FilmItem) => {
  if (item === "gap") return FILM_GROUP_GAP;
  if (item === "apostrophe") {
    return (FILM_APOSTROPHE.width + FILM_APOSTROPHE.margin) * FILM_DIGIT;
  }
  return DIGIT_WIDTH * FILM_DIGIT;
};

const filmWidth = (items: FilmItem[]) =>
  items.reduce((width, item) => width + filmItemWidth(item), 0) +
  FILM_ITEM_GAP * (items.length - 1);

/** Pinta los dígitos y el apóstrofo desde `left` con el `fillStyle` y la sombra que tenga `ctx`. */
const fillFilmItems = (
  ctx: CanvasRenderingContext2D,
  items: FilmItem[],
  left: number
) => {
  const top = -FILM_DIGIT / 2;
  let x = left;
  for (const item of items) {
    if (item === "apostrophe") {
      const width = FILM_APOSTROPHE.width * FILM_DIGIT;
      const height = FILM_APOSTROPHE.height * FILM_DIGIT;
      ctx.save();
      ctx.translate(x + width / 2, top + height / 2);
      ctx.transform(1, 0, FILM_APOSTROPHE_SKEW, 1, 0, 0);
      ctx.fillRect(-width / 2, -height / 2, width, height);
      ctx.restore();
    } else if (item !== "gap") {
      fillSegments(ctx, item.digit, x, top, FILM_DIGIT, true);
    }
    x += filmItemWidth(item) + FILM_ITEM_GAP;
  }
};

const film: DatePainter = {
  size: (_ctx, date) => ({
    width: filmWidth(filmItems(date)),
    height: FILM_DIGIT,
  }),
  draw: (ctx, date, size) => {
    const { accent } = DATE_TONES.film[date.color];
    const items = filmItems(date);
    ctx.transform(1, 0, FILM_SKEW, 1, 0, 0);
    ctx.fillStyle = accent;
    // El brillo del boceto: uno ancho y suave y otro estrecho.
    setShadow(ctx, withAlpha(accent, 0.55), 0.22 * FILM_DIGIT);
    fillFilmItems(ctx, items, -size.width / 2);
    setShadow(ctx, accent, 0.05 * FILM_DIGIT);
    fillFilmItems(ctx, items, -size.width / 2);
  },
};

/* Elegante: el día de la semana con letra de mano y la fecha en romanas. */

const ELEGANT_WEEKDAY: TextStyle = {
  font: "dancingScript",
  weight: 700,
  size: 19,
};
const ELEGANT_WEEKDAY_LINE = 19 * 1.15;
const ELEGANT_DATE: TextStyle = {
  font: "cinzel",
  weight: 600,
  size: 6,
  spacing: 0.14 * 6,
};
const ELEGANT_YEAR: TextStyle = {
  font: "cinzel",
  weight: 600,
  size: 5,
  spacing: 0.3 * 5,
};
const ELEGANT_DATE_GAP = 1;
const ELEGANT_YEAR_GAP = 2;
const ELEGANT_HEIGHT =
  ELEGANT_WEEKDAY_LINE +
  ELEGANT_DATE_GAP +
  ELEGANT_DATE.size +
  ELEGANT_YEAR_GAP +
  ELEGANT_YEAR.size;

const elegantLines = (date: DateElement) => ({
  weekday: capitalize(weekdayName(dateOf(date))),
  date: upperCase(`${date.day} de ${monthName(dateOf(date))}`),
  year: String(date.year),
});

const elegant: DatePainter = {
  size: (ctx, date) => {
    const lines = elegantLines(date);
    return {
      width: Math.max(
        textWidth(ctx, lines.weekday, ELEGANT_WEEKDAY),
        textWidth(ctx, lines.date, ELEGANT_DATE),
        textWidth(ctx, lines.year, ELEGANT_YEAR)
      ),
      height: ELEGANT_HEIGHT,
    };
  },
  draw: (ctx, date, size) => {
    const tone = DATE_TONES.elegant[date.color];
    const lines = elegantLines(date);
    const top = -size.height / 2;
    const dateTop = top + ELEGANT_WEEKDAY_LINE + ELEGANT_DATE_GAP;
    ctx.fillStyle = tone.ink;
    setShadow(ctx, tone.shadow, 2, 0.5);
    drawCenteredLine(
      ctx,
      lines.weekday,
      0,
      top,
      ELEGANT_WEEKDAY,
      ELEGANT_WEEKDAY_LINE
    );
    drawCenteredLine(ctx, lines.date, 0, dateTop, ELEGANT_DATE);
    drawCenteredLine(
      ctx,
      lines.year,
      0,
      dateTop + ELEGANT_DATE.size + ELEGANT_YEAR_GAP,
      ELEGANT_YEAR
    );
  },
};

/* Píldora: el icono del calendario y la fecha corta, como la de la hora. */

const PILL_TEXT = rubik(600, 11);

const pill: DatePainter = {
  size: (ctx, date) =>
    pillSize(textWidth(ctx, pillDateText(dateOf(date)), PILL_TEXT)),
  draw: (ctx, date, size) => {
    const tone = DATE_TONES.pill[date.color];
    const start = drawPillShell(ctx, size, tone, ICONS.calendar);
    ctx.fillStyle = tone.ink;
    drawText(
      ctx,
      pillDateText(dateOf(date)),
      start,
      lineBaseline(ctx, PILL_TEXT, -PILL_TEXT.size / 2),
      PILL_TEXT
    );
  },
};

/* Etiqueta: la cinta de una rotuladora, con las letras en relieve. */

const LABEL = { height: 20, padding: 6, radius: 1.6 } as const;
const LABEL_TEXT: TextStyle = {
  font: "sourceCodePro",
  weight: 700,
  size: 7.2,
  spacing: 0.1 * 7.2,
};
const LABEL_TILT = (-4 * Math.PI) / 180;

const labelText = (date: DateElement) =>
  upperCase(
    `${weekdayShortName(dateOf(date))} ${date.day} ${monthShortName(dateOf(date))} ${date.year}`
  );

const tapeWidth = (ctx: CanvasRenderingContext2D, date: DateElement) =>
  textWidth(ctx, labelText(date), LABEL_TEXT) + 2 * LABEL.padding;

const label: DatePainter = {
  // La caja de la cinta girada.
  size: (ctx, date) => {
    const width = tapeWidth(ctx, date);
    const cos = Math.cos(LABEL_TILT);
    const sin = Math.abs(Math.sin(LABEL_TILT));
    return {
      width: width * cos + LABEL.height * sin,
      height: width * sin + LABEL.height * cos,
    };
  },
  draw: (ctx, date) => {
    const { accent } = DATE_TONES.label[date.color];
    const width = tapeWidth(ctx, date);
    const top = -LABEL.height / 2;
    ctx.rotate(LABEL_TILT);
    ctx.save();
    const gradient = ctx.createLinearGradient(0, top, 0, -top);
    gradient.addColorStop(0, mixColors(accent, "#ffffff", 0.22));
    gradient.addColorStop(0.18, accent);
    gradient.addColorStop(0.82, accent);
    gradient.addColorStop(1, mixColors(accent, "#000000", 0.3));
    ctx.fillStyle = gradient;
    setShadow(ctx, "rgba(0, 0, 0, 0.35)", 3, 1.2);
    ctx.beginPath();
    ctx.roundRect(-width / 2, top, width, LABEL.height, LABEL.radius);
    ctx.fill();
    ctx.restore();
    clearShadow(ctx);
    const text = labelText(date);
    const baseline = lineBaseline(ctx, LABEL_TEXT, -LABEL_TEXT.size / 2);
    // El relieve: una luz arriba y una sombra abajo, sin desenfocar.
    const layers: [string, number][] = [
      ["rgba(255, 255, 255, 0.3)", -0.2],
      ["rgba(0, 0, 0, 0.45)", 0.35],
      ["rgba(255, 255, 255, 0.94)", 0],
    ];
    for (const [color, offsetY] of layers) {
      ctx.fillStyle = color;
      drawCenteredText(ctx, text, 0, baseline + offsetY, LABEL_TEXT);
    }
  },
};

export const DATE_PAINTERS: Record<DateDesign, DatePainter> = {
  calendar,
  month,
  week,
  stamp,
  film,
  elegant,
  pill,
  label,
};
