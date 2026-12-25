import {
  BODY_PADDING,
  ICON_SIZE,
  LINE_HEIGHT,
  MAX_LINES,
  PILL_HEIGHT,
  PILL_PADDING_END,
  PILL_PADDING_START,
  PILL_TEXT_START,
  TOAST_WIDTH,
} from "./toastSizes";
import type { ToastAnchor, ToastConfig, ToastKind } from "./toastTypes";

/*
 * Lo que mide una notificación con sus textos: el ancho de la cápsula, las
 * líneas de la descripción y el alto. Las medidas fijas están en `toastSizes`.
 */

/** Lo más ancha que puede ser la cápsula: deja ver la curva que la une a la caja. */
const MAX_PILL_WIDTH = TOAST_WIDTH - 30;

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
  /** Dónde empieza el título en la cápsula: sin icono, más a la izquierda. */
  titleStart: number;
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

const pillWidth = (text: string, textStart: number, measure: MeasureText) =>
  text
    ? textStart + measure(text, "title") + PILL_PADDING_END
    : PILL_PADDING_START + ICON_SIZE + PILL_PADDING_START;

/** Sin icono, el título empieza con el mismo margen con que termina. */
export const titleStartOf = (kind: ToastKind) =>
  kind === "none" ? PILL_PADDING_END : PILL_TEXT_START;

export const layoutToast = (
  config: Pick<
    ToastConfig,
    "kind" | "anchor" | "title" | "description" | "isLoading" | "loadingText"
  >,
  measure: MeasureText
): ToastLayout => {
  const titleStart = titleStartOf(config.kind);
  const maxTextWidth = MAX_PILL_WIDTH - PILL_TEXT_START - PILL_PADDING_END;
  const title = fitText(
    config.title.trim(),
    MAX_PILL_WIDTH - titleStart - PILL_PADDING_END,
    "title",
    measure
  );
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
    titleStart,
    titlePillWidth: pillWidth(title, titleStart, measure),
    loadingPillWidth: pillWidth(loadingText, PILL_TEXT_START, measure),
    lines,
    bodyHeight,
  };
};
