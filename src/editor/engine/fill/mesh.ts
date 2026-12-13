import { arrayMove } from "@dnd-kit/helpers";
import { createId } from "../../../lib/createId";
import type { MeshBlob, MeshGradient, Point } from "../../model/types";

export const MIN_BLOBS = 1;
export const MAX_BLOBS = 7;

/**
 * Difuminado con el que cada mancha es una campana de Gauss, como en el
 * ejemplo del que salen las manchas: el valor que se da a los presets.
 */
export const GAUSSIAN_BLUR = 0.7;

/** Opacidad por debajo de la cual una mancha ya no cambia el color (8 bits). */
const MIN_WEIGHT = 1 / 255;

/** Paradas con las que se dibuja la caída de cada mancha. */
const PROFILE_STOPS = 32;

/** Exponente de la caída sin difuminado: borde definido (pero suave). */
const SHARPEST_EXPONENT = 10;

/**
 * Exponente con el difuminado al máximo: colas largas. Con menos de 1,5 el
 * centro de cada mancha se ve como un punto brillante (con 1 tiene un pico).
 */
const SOFTEST_EXPONENT = 1.5;

/** Curva entre los dos, elegida para que con `GAUSSIAN_BLUR` sea 2 (la campana). */
const EXPONENT_CURVE =
  Math.log((2 - SOFTEST_EXPONENT) / (SHARPEST_EXPONENT - SOFTEST_EXPONENT)) /
  Math.log(1 - GAUSSIAN_BLUR);

/**
 * Exponente de la caída según el difuminado: 10 con 0, 2 con
 * `GAUSSIAN_BLUR` (campana de Gauss) y 1,5 con 1.
 */
export const profileExponent = (blur: number) =>
  SOFTEST_EXPONENT +
  (SHARPEST_EXPONENT - SOFTEST_EXPONENT) * (1 - blur) ** EXPONENT_CURVE;

/**
 * Opacidad de una mancha a una distancia de su centro, medida en tamaños:
 * `intensidad · 2^−(d^p)`. A un tamaño de distancia queda a la mitad, sea
 * cual sea el difuminado; el difuminado solo cambia lo suave del borde.
 */
export const blobWeight = (
  intensity: number,
  distance: number,
  exponent: number
) => intensity * 2 ** -(distance ** exponent);

export interface ProfileStop {
  /** Posición entre el centro (0) y el final de la mancha (1). */
  offset: number;
  /** Opacidad del color de la mancha, de 0 a 1. */
  alpha: number;
}

export interface BlobProfile {
  /** Hasta dónde llega la mancha, en proporción del lado mayor. */
  radius: number;
  stops: ProfileStop[];
}

/**
 * La caída de una mancha como paradas de un degradado radial, del centro
 * hasta donde deja de verse. El lienzo y la vista previa en CSS dibujan las
 * mismas paradas, así que se ven igual. null si la mancha no se ve.
 */
export const blobProfile = (
  { size, intensity }: MeshBlob,
  blur: number
): BlobProfile | null => {
  if (size <= 0 || intensity <= MIN_WEIGHT) return null;
  const exponent = profileExponent(blur);
  // Distancia (en tamaños) a la que la opacidad baja a MIN_WEIGHT.
  const reach = Math.log2(intensity / MIN_WEIGHT) ** (1 / exponent);
  const last = PROFILE_STOPS - 1;
  const stops = Array.from({ length: PROFILE_STOPS }, (_, index) => {
    const offset = index / last;
    const alpha =
      index === last ? 0 : blobWeight(intensity, offset * reach, exponent);
    return { offset, alpha: +alpha.toFixed(4) };
  });
  return { radius: size * reach, stops };
};

const distanceToNearest = (point: Point, others: readonly Point[]) =>
  Math.min(
    ...others.map((other) => Math.hypot(other.x - point.x, other.y - point.y))
  );

/** El candidato más alejado de los puntos ya ocupados. */
const farthestCandidate = (
  candidates: readonly Point[],
  taken: readonly Point[]
): Point => {
  if (!taken.length) return candidates[0];
  let best = candidates[0];
  let bestDistance = -1;
  for (const candidate of candidates) {
    const distance = distanceToNearest(candidate, taken);
    if (distance > bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
};

/** Rejilla de 5 × 5 donde se busca hueco para una mancha nueva. */
const FREE_SPOTS: readonly Point[] = Array.from({ length: 25 }, (_, index) => ({
  x: 0.1 + (index % 5) * 0.2,
  y: 0.1 + Math.floor(index / 5) * 0.2,
}));

/**
 * Añade una copia de `model` (color, tamaño e intensidad) en el hueco más
 * libre, para que se vea y no tape otra mancha. Como mucho `MAX_BLOBS`.
 */
export const addBlob = (
  mesh: MeshGradient,
  model: MeshBlob,
  id: string = createId()
): MeshGradient => {
  if (mesh.blobs.length >= MAX_BLOBS) return mesh;
  const taken = mesh.blobs.map((blob) => blob.center);
  const center = farthestCandidate(FREE_SPOTS, taken);
  return { ...mesh, blobs: [...mesh.blobs, { ...model, id, center }] };
};

export const removeBlob = (mesh: MeshGradient, id: string): MeshGradient =>
  mesh.blobs.length <= MIN_BLOBS
    ? mesh
    : { ...mesh, blobs: mesh.blobs.filter((blob) => blob.id !== id) };

/**
 * Cambia de sitio una mancha en la lista: la que va después se pinta encima.
 * Un sitio fuera de la lista no cambia nada.
 */
export const moveBlob = (
  mesh: MeshGradient,
  from: number,
  to: number
): MeshGradient => {
  const isInside = (index: number) => index >= 0 && index < mesh.blobs.length;
  if (from === to || !isInside(from) || !isInside(to)) return mesh;
  return { ...mesh, blobs: arrayMove(mesh.blobs, from, to) };
};

export const updateBlob = (
  mesh: MeshGradient,
  id: string,
  patch: Partial<Omit<MeshBlob, "id">>
): MeshGradient => ({
  ...mesh,
  blobs: mesh.blobs.map((blob) =>
    blob.id === id ? { ...blob, ...patch } : blob
  ),
});

/** Candidatos al azar que se prueban por mancha al mezclar. */
const SHUFFLE_CANDIDATES = 12;

/**
 * Pone cada mancha en un sitio al azar, sin cambiar nada más. De varios
 * sitios al azar elige el más alejado de las anteriores, para que queden
 * repartidas y no amontonadas.
 */
export const shuffleBlobs = (
  mesh: MeshGradient,
  random: () => number = Math.random
): MeshGradient => {
  const taken: Point[] = [];
  const blobs = mesh.blobs.map((blob) => {
    const candidates = Array.from({ length: SHUFFLE_CANDIDATES }, () => ({
      x: random(),
      y: random(),
    }));
    const center = farthestCandidate(candidates, taken);
    taken.push(center);
    return { ...blob, center };
  });
  return { ...mesh, blobs };
};
