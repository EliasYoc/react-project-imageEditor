import type {
  ToastConfig,
  ToastKind,
  ToastRgb,
  ToastTheme,
} from "./toastTypes";

/** El contraste mínimo del título con el fondo (WCAG, texto normal). */
export const MIN_TITLE_CONTRAST = 4.5;

const hex = (value: string): ToastRgb => ({
  r: parseInt(value.slice(1, 3), 16),
  g: parseInt(value.slice(3, 5), 16),
  b: parseInt(value.slice(5, 7), 16),
});

/** Un color para el fondo claro y otro, más luminoso, para el oscuro. */
type ThemeColors = Record<ToastTheme, ToastRgb>;

const tone = (light: string, dark: string): ThemeColors => ({
  light: hex(light),
  dark: hex(dark),
});

/** Cuál de los tonos de su tipo lleva una notificación (ver `TOAST_KIND_TONES`). */
export type ToastTone = 0 | 1 | 2 | 3;

/**
 * Los tonos de cada tipo, todos del mismo color: verdes en Éxito, rojos en
 * Error, anaranjados en Aviso y azules en Info. El primero es el del tipo.
 * «none» (Ninguno) pinta el título del color del texto; sus tonos son para
 * el color de fondo.
 * Todos se leen sobre el fondo claro y el oscuro (4,5:1) salvo el rojo del
 * tipo, que sobre el claro se queda en 4,4: al pintarlo se oscurece lo justo
 * (`readableColor`).
 */
export const TOAST_KIND_TONES: Record<
  ToastKind,
  readonly [ThemeColors, ThemeColors, ThemeColors, ThemeColors]
> = {
  success: [
    tone("#15803d", "#4ade80"),
    tone("#047857", "#34d399"),
    tone("#4d7c0f", "#a3e635"),
    tone("#166534", "#86efac"),
  ],
  error: [
    tone("#dc2626", "#f87171"),
    tone("#be123c", "#fb7185"),
    tone("#991b1b", "#fca5a5"),
    tone("#b83a26", "#ff8a75"),
  ],
  warning: [
    tone("#b45309", "#fbbf24"),
    tone("#c2410c", "#fb923c"),
    tone("#8f5a04", "#facc15"),
    tone("#92400e", "#fcd34d"),
  ],
  info: [
    tone("#2563eb", "#60a5fa"),
    tone("#0369a1", "#38bdf8"),
    tone("#4f46e5", "#818cf8"),
    tone("#0e7490", "#22d3ee"),
  ],
  // Sin tipo: colores que no usa ninguno de los demás.
  none: [
    tone("#52525b", "#d4d4d8"),
    tone("#7c3aed", "#a78bfa"),
    tone("#be185d", "#f472b6"),
    tone("#0f766e", "#2dd4bf"),
  ],
};

/** Los colores de la notificación que no dependen del tipo. */
interface Surface {
  background: ToastRgb;
  /** El título sin color de tipo («none»). */
  text: ToastRgb;
  description: ToastRgb;
  /** El círculo y el texto de «cargando». */
  neutral: ToastRgb;
  /** Un borde fino, o null si no lleva. */
  border: string | null;
  shadow: string;
}

const SURFACES: Record<ToastTheme, Surface> = {
  light: {
    background: hex("#f4f4f5"),
    text: hex("#18181b"),
    description: hex("#52525b"),
    neutral: hex("#3f3f46"),
    border: null,
    shadow: "rgba(0, 0, 0, 0.28)",
  },
  dark: {
    background: hex("#1f1f22"),
    text: hex("#fafafa"),
    description: hex("#a1a1aa"),
    neutral: hex("#d4d4d8"),
    border: "rgba(255, 255, 255, 0.1)",
    shadow: "rgba(0, 0, 0, 0.55)",
  },
};

/** Un canal sRGB (0–255) en luz lineal, como pide la fórmula de WCAG. */
const toLinear = (channel: number) => {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

const luminance = ({ r, g, b }: ToastRgb) =>
  0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

/** Contraste de WCAG entre dos colores, de 1 a 21. */
export const contrastRatio = (a: ToastRgb, b: ToastRgb) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

const mix = (from: ToastRgb, to: ToastRgb, amount: number): ToastRgb => ({
  r: Math.round(from.r + (to.r - from.r) * amount),
  g: Math.round(from.g + (to.g - from.g) * amount),
  b: Math.round(from.b + (to.b - from.b) * amount),
});

const BLACK: ToastRgb = { r: 0, g: 0, b: 0 };
const WHITE: ToastRgb = { r: 255, g: 255, b: 255 };
/** El texto oscuro sobre un fondo de color vivo: casi negro, como el claro. */
const NEAR_BLACK: ToastRgb = { r: 17, g: 17, b: 17 };

/**
 * `color` oscurecido (sobre un fondo claro) o aclarado (sobre uno oscuro)
 * lo justo para que se lea sobre `background`. Si ya se lee, no cambia.
 */
export const readableColor = (
  color: ToastRgb,
  background: ToastRgb,
  minContrast = MIN_TITLE_CONTRAST
) => {
  const target = luminance(background) > 0.5 ? BLACK : WHITE;
  for (let amount = 0; amount < 1; amount += 0.02) {
    const candidate = mix(color, target, amount);
    if (contrastRatio(candidate, background) >= minContrast) return candidate;
  }
  return target;
};

/** `rgb()` o `rgba()` de CSS, que entiende Canvas 2D. */
export const rgbToCss = ({ r, g, b }: ToastRgb, alpha = 1) =>
  alpha === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;

/** Los colores con que se pinta una notificación, ya en texto de CSS. */
export interface ToastColors {
  /** El círculo de fondo del icono (el trazo del icono va con `title`). */
  accent: ToastRgb;
  title: string;
  background: string;
  description: string;
  neutral: string;
  border: string | null;
  shadow: string;
}

/**
 * Qué versión del tono se usa. Con el color en el fondo va al revés que el
 * tema: el vivo (el de los títulos oscuros) con el claro, y el intenso con
 * el oscuro. Así el claro lleva texto negro y el oscuro, blanco.
 */
export const toneVariant = (
  theme: ToastTheme,
  hasColorBackground: boolean
): ToastTheme =>
  hasColorBackground ? (theme === "light" ? "dark" : "light") : theme;

/** Con el color en el fondo, todo lo de dentro va en blanco o negro. */
const colorBackgroundColors = (
  color: ToastRgb,
  theme: ToastTheme
): ToastColors => {
  const text =
    contrastRatio(WHITE, color) >= contrastRatio(NEAR_BLACK, color)
      ? WHITE
      : NEAR_BLACK;
  return {
    accent: text,
    title: rgbToCss(text),
    background: rgbToCss(color),
    description: rgbToCss(text, 0.85),
    neutral: rgbToCss(text),
    border: null,
    shadow: SURFACES[theme].shadow,
  };
};

export const toastColors = ({
  kind,
  theme,
  accent,
  hasColorBackground,
}: Pick<
  ToastConfig,
  "kind" | "theme" | "accent" | "hasColorBackground"
>): ToastColors => {
  const color =
    accent ?? TOAST_KIND_TONES[kind][0][toneVariant(theme, hasColorBackground)];
  if (hasColorBackground) return colorBackgroundColors(color, theme);
  const surface = SURFACES[theme];
  return {
    accent: color,
    title: rgbToCss(
      kind === "none" ? surface.text : readableColor(color, surface.background)
    ),
    background: rgbToCss(surface.background),
    description: rgbToCss(surface.description),
    neutral: rgbToCss(surface.neutral),
    border: surface.border,
    shadow: surface.shadow,
  };
};
