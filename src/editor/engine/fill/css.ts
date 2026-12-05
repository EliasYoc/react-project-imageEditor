import { rgbaToCss } from "../../model/color";
import type {
  ColorStop,
  Gradient,
  MeshBlob,
  MeshGradient,
  RadialShape,
  Size,
} from "../../model/types";
import { blobProfile } from "./mesh";
import { conicStops, sortStops, type PaintStop } from "./stops";

const percent = (value: number) => `${+(value * 100).toFixed(2)}%`;

const cssStops = (stops: readonly PaintStop[]) =>
  sortStops(stops)
    .map((stop) => `${rgbaToCss(stop.color)} ${percent(stop.offset)}`)
    .join(", ");

/**
 * El mismo degradado en CSS. Como el motor usa la geometría de CSS, una
 * vista previa con este `background` se ve igual que el lienzo.
 *
 * `radialShape`: en el fondo, la del degradado (óvalo si no tiene); el
 * texto pide siempre un círculo.
 */
export const gradientToCss = (
  gradient: Gradient,
  radialShape: RadialShape = gradient.radialShape ?? "ellipse"
) => {
  const stops = cssStops(gradient.stops);
  const at = `${percent(gradient.center.x)} ${percent(gradient.center.y)}`;
  switch (gradient.type) {
    case "linear":
      return `linear-gradient(${gradient.angle}deg, ${stops})`;
    case "radial":
      return `radial-gradient(${radialShape} farthest-corner at ${at}, ${stops})`;
    case "conic":
      return `conic-gradient(from ${gradient.angle}deg at ${at}, ${cssStops(conicStops(gradient))})`;
  }
};

/**
 * Una mancha como `radial-gradient`. CSS no admite porcentajes en un
 * círculo: se pide una elipse con los radios en porcentaje del ancho y del
 * alto, que en una caja con las proporciones del documento es un círculo.
 */
const blobToCss = (blob: MeshBlob, blur: number, { width, height }: Size) => {
  const profile = blobProfile(blob, blur);
  if (!profile) return null;
  const radius = profile.radius * Math.max(width, height);
  const stops = profile.stops
    .map(
      ({ offset, alpha }) =>
        `${rgbaToCss({ ...blob.color, a: alpha })} ${percent(offset)}`
    )
    .join(", ");
  const at = `${percent(blob.center.x)} ${percent(blob.center.y)}`;
  return `radial-gradient(${percent(radius / width)} ${percent(radius / height)} at ${at}, ${stops})`;
};

/**
 * El degradado de manchas en CSS, para una caja con las proporciones de
 * `size`, con las mismas paradas que el lienzo (sin el grano). En CSS la
 * primera capa queda encima: las manchas van al revés y la base al final.
 */
export const meshToCss = (mesh: MeshGradient, size: Size) => {
  const base = rgbaToCss(mesh.base);
  const blobs = mesh.blobs
    .map((blob) => blobToCss(blob, mesh.blur, size))
    .filter((layer) => layer !== null)
    .reverse();
  return [...blobs, `linear-gradient(${base}, ${base})`].join(", ");
};

/** Las paradas de izquierda a derecha (la barra para editarlas). */
export const stopsToCss = (stops: readonly ColorStop[]) =>
  `linear-gradient(90deg, ${cssStops(stops)})`;
