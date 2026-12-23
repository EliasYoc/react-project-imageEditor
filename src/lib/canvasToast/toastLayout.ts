import type { ToastAnchor, ToastConfig } from "./toastTypes";

/*
 * Las medidas de la notificación, en «unidades de notificación»: quien la
 * pinta las escala al tamaño que quiera. La caja abierta mide siempre
 * `TOAST_WIDTH` de ancho; la cápsula del título, lo que su texto.
 */

export const TOAST_WIDTH = 250;
export const PILL_HEIGHT = 34;
/** Margen de la caja de la descripción. */
export const BODY_PADDING = 14;
export const LINE_HEIGHT = 18;
/** Cuántas líneas de descripción caben; la última acaba en «…» si sobra. */
export const MAX_LINES = 3;
/** Margen izquierdo de la cápsula hasta el icono. */
export const PILL_PADDING_START = 12;
/** Margen derecho de la cápsula tras el texto. */
export const PILL_PADDING_END = 14;
/** Lo que ocupa el icono (o el círculo de «cargando»). */
export const ICON_SIZE = 18;
/** Espacio entre el icono y el texto. */
export const ICON_GAP = 7;
/** Lo más ancha que puede ser la cápsula: deja ver la curva que la une a la caja. */
const MAX_PILL_WIDTH = TOAST_WIDTH - 30;

/** Dónde empieza el texto de la cápsula, desde su borde izquierdo. */
export const PILL_TEXT_START = PILL_PADDING_START + ICON_SIZE + ICON_GAP;

/** Los dos textos de la notificación: el de la cápsula y el de la caja. */
export type ToastTextRole = "title" | "body";

export const TOAST_TEXT_STYLES: Record<
  ToastTextRole,
  { size: number; weight: number }
> = {
  title: { size: 13, weight: 600 },
  body: { size: 12.5, weight: 400 },
};

/** El `font` de Canvas 2D para un texto de la notificación. */
export const toastFont = (role: ToastTextRole, fontFamily: string) =>
  `${TOAST_TEXT_STYLES[role].weight} ${TOAST_TEXT_STYLES[role].size}px ${fontFamily}`;

/** Mide el ancho de un texto con el estilo de `role`, en unidades de notificación. */
export type MeasureText = (text: string, role: ToastTextRole) => number;

export interface ToastLayout {
  anchor: ToastAnchor;
  width: number;
  /** El alto del marco: la cápsula más la caja abierta. */
  height: number;
  /** El título, cortado con «…» si no cabe. */
  title: string;
  loadingText: string;
  /** El ancho de la cápsula con el título y con el texto de «cargando». */
  titlePillWidth: number;
  loadingPillWidth: number;
  /** Las líneas de la descripción (ninguna si no tiene). */
  lines: string[];
  /** El alto de la caja abierta (0 sin descripción). */
  bodyHeight: number;
}

/** `text` acabado en «…», recortado para que no pase de `maxWidth`. */
const withEllipsis = (
  text: string,
  maxWidth: number,
  role: ToastTextRole,
  measure: MeasureText
) => {
  let cut = text;
  while (cut && measure(`${cut}…`, role) > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
};

/** `text` tal cual si cabe en `maxWidth` y, si no, recortado con «…». */
const fitText = (
  text: string,
  maxWidth: number,
  role: ToastTextRole,
  measure: MeasureText
) =>
  measure(text, role) <= maxWidth
    ? text
    : withEllipsis(text, maxWidth, role, measure);

/**
 * Reparte `text` en líneas de `maxWidth` como mucho, palabra a palabra. Si
 * no cabe en `maxLines`, la última acaba en «…»; una palabra más larga que
 * una línea también se corta.
 */
export const wrapLines = (
  text: string,
  maxWidth: number,
  maxLines: number,
  role: ToastTextRole,
  measure: MeasureText
) => {
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (!line || measure(candidate, role) <= maxWidth) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  const kept = lines
    .slice(0, maxLines)
    .map((keptLine) => fitText(keptLine, maxWidth, role, measure));
  if (lines.length > maxLines) {
    kept[maxLines - 1] = withEllipsis(
      lines[maxLines - 1],
      maxWidth,
      role,
      measure
    );
  }
  return kept;
};

const pillWidth = (text: string, measure: MeasureText) =>
  text
    ? PILL_TEXT_START + measure(text, "title") + PILL_PADDING_END
    : PILL_PADDING_START + ICON_SIZE + PILL_PADDING_START;

export const layoutToast = (
  config: Pick<
    ToastConfig,
    "anchor" | "title" | "description" | "isLoading" | "loadingText"
  >,
  measure: MeasureText
): ToastLayout => {
  const maxTextWidth = MAX_PILL_WIDTH - PILL_TEXT_START - PILL_PADDING_END;
  const title = fitText(config.title.trim(), maxTextWidth, "title", measure);
  const loadingText = config.isLoading
    ? fitText(config.loadingText.trim(), maxTextWidth, "title", measure)
    : "";
  const lines = config.description.trim()
    ? wrapLines(
        config.description,
        TOAST_WIDTH - 2 * BODY_PADDING,
        MAX_LINES,
        "body",
        measure
      )
    : [];
  const bodyHeight = lines.length
    ? 2 * BODY_PADDING + lines.length * LINE_HEIGHT - 2
    : 0;
  return {
    anchor: config.anchor,
    width: TOAST_WIDTH,
    height: PILL_HEIGHT + bodyHeight,
    title,
    loadingText,
    titlePillWidth: pillWidth(title, measure),
    loadingPillWidth: pillWidth(loadingText, measure),
    lines,
    bodyHeight,
  };
};
