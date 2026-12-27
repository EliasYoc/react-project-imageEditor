import type { DateDesign, StickerColor, TimeDesign } from "../../model/types";

/*
 * Los tres colores de cada diseño de hora y de fecha, los del boceto
 * aprobado. `swatch` es el círculo de «Color» en el panel: el color que mejor
 * representa a cada uno.
 */

type Three<T> = readonly [T, T, T];

const SHADOW_ON_LIGHT = "rgba(0, 0, 0, 0.45)";
const SHADOW_ON_DARK = "rgba(255, 255, 255, 0.5)";
const SHADOW_STRONG = "rgba(0, 0, 0, 0.5)";

export const TIME_TONES = {
  big: [
    { ink: "#ffffff", shadow: SHADOW_ON_LIGHT },
    { ink: "#141414", shadow: SHADOW_ON_DARK },
    { ink: "#ffd66b", shadow: SHADOW_STRONG },
  ],
  pill: [
    { bg: "#ffffff", ink: "#151515", accent: "#ff6a3d" },
    { bg: "#1c1c1e", ink: "#ffffff", accent: "#ffb340" },
    { bg: "#2f6bff", ink: "#ffffff", accent: "#ffffff" },
  ],
  hands: [
    { bg: "#fbfaf7", ink: "#1a1a1a", rim: "#1a1a1a", accent: "#e8590c" },
    { bg: "#16181d", ink: "#f2f2f2", rim: "#f2f2f2", accent: "#ffb000" },
    { bg: "#f3e6cf", ink: "#3b2a1a", rim: "#8a6a45", accent: "#b5332e" },
  ],
  flip: [
    { bg: "#1d1d1f", ink: "#f4f4f4" },
    { bg: "#f2f0ea", ink: "#1d1d1f" },
    { bg: "#e2651e", ink: "#fff7ec" },
  ],
  alarm: [
    { ink: "#ff3b30", ghost: "rgba(255, 59, 48, 0.09)" },
    { ink: "#3dff7a", ghost: "rgba(61, 255, 122, 0.08)" },
    { ink: "#4fc3ff", ghost: "rgba(79, 195, 255, 0.08)" },
  ],
  neon: [{ glow: "#ff2d95" }, { glow: "#22b8ff" }, { glow: "#39ff88" }],
  card: [
    { bg: "#ffffff", ink: "#141414", sub: "#6b6b6b", accent: "#ff9f0a" },
    { bg: "#1c1c1e", ink: "#ffffff", sub: "#a1a1a6", accent: "#ffd60a" },
    { bg: "#1f3a8a", ink: "#ffffff", sub: "#c7d4ff", accent: "#ffd60a" },
  ],
  pixel: [
    { ink: "#ffffff", shadow: "#1b1b1b" },
    { ink: "#ffd23f", shadow: "#3a1f00" },
    { ink: "#57ff6b", shadow: "#0b2b10" },
  ],
} as const;

export const DATE_TONES = {
  calendar: [
    { accent: "#e5383b" },
    { accent: "#2563eb" },
    { accent: "#262626" },
  ],
  month: [
    { bg: "#ffffff", ink: "#1a1a1a", sub: "#8a8a8a", accent: "#e5383b" },
    { bg: "#1c1c1e", ink: "#f5f5f5", sub: "#8e8e93", accent: "#ff453a" },
    { bg: "#fff4e6", ink: "#3d2b1f", sub: "#a08a78", accent: "#e8590c" },
  ],
  week: [
    { bg: "#ffffff", ink: "#1a1a1a", sub: "#8a8a8a", accent: "#2f6bff" },
    { bg: "#1c1c1e", ink: "#f5f5f5", sub: "#8e8e93", accent: "#0a84ff" },
    { bg: "#ffe3ec", ink: "#3b1f2b", sub: "#9c6b7d", accent: "#e0457b" },
  ],
  stamp: [{ accent: "#2a4fa8" }, { accent: "#c0392b" }, { accent: "#1d1d1d" }],
  film: [{ accent: "#ff8a1f" }, { accent: "#ff4d2e" }, { accent: "#ffd23f" }],
  elegant: [
    { ink: "#ffffff", shadow: SHADOW_ON_LIGHT },
    { ink: "#151515", shadow: SHADOW_ON_DARK },
    { ink: "#f1cf7a", shadow: SHADOW_STRONG },
  ],
  pill: [
    { bg: "#ffffff", ink: "#151515", accent: "#e5383b" },
    { bg: "#1c1c1e", ink: "#ffffff", accent: "#ff9f0a" },
    { bg: "#2f6bff", ink: "#ffffff", accent: "#ffffff" },
  ],
  label: [{ accent: "#1a1a1a" }, { accent: "#c62828" }, { accent: "#1e4fbf" }],
} as const;

const swatchesOf = <T>(
  tones: readonly T[],
  pick: (tone: T) => string
): Three<string> => {
  const [first, second, third] = tones.map(pick);
  return [first, second, third];
};

/** El círculo de cada color en «Color», por diseño. */
export const TIME_SWATCHES: Record<TimeDesign, Three<string>> = {
  big: swatchesOf(TIME_TONES.big, (tone) => tone.ink),
  pill: swatchesOf(TIME_TONES.pill, (tone) => tone.bg),
  hands: swatchesOf(TIME_TONES.hands, (tone) => tone.bg),
  flip: swatchesOf(TIME_TONES.flip, (tone) => tone.bg),
  alarm: swatchesOf(TIME_TONES.alarm, (tone) => tone.ink),
  neon: swatchesOf(TIME_TONES.neon, (tone) => tone.glow),
  card: swatchesOf(TIME_TONES.card, (tone) => tone.bg),
  pixel: swatchesOf(TIME_TONES.pixel, (tone) => tone.ink),
};

export const DATE_SWATCHES: Record<DateDesign, Three<string>> = {
  calendar: swatchesOf(DATE_TONES.calendar, (tone) => tone.accent),
  month: swatchesOf(DATE_TONES.month, (tone) => tone.bg),
  week: swatchesOf(DATE_TONES.week, (tone) => tone.bg),
  stamp: swatchesOf(DATE_TONES.stamp, (tone) => tone.accent),
  film: swatchesOf(DATE_TONES.film, (tone) => tone.accent),
  elegant: swatchesOf(DATE_TONES.elegant, (tone) => tone.ink),
  pill: swatchesOf(DATE_TONES.pill, (tone) => tone.bg),
  label: swatchesOf(DATE_TONES.label, (tone) => tone.accent),
};

/** Los tres colores, en el orden en que salen en «Color». */
export const STICKER_COLORS: readonly StickerColor[] = [0, 1, 2];

/** Los diseños en el orden del panel; tocar el sticker pasa al siguiente. */
export const TIME_DESIGNS = Object.keys(TIME_SWATCHES) as TimeDesign[];
export const DATE_DESIGNS = Object.keys(DATE_SWATCHES) as DateDesign[];
