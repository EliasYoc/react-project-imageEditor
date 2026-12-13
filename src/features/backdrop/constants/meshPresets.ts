import { GAUSSIAN_BLUR } from "../../../editor/engine/fill/mesh";
import {
  STILL_MOTION,
  defaultBlobMotion,
} from "../../../editor/engine/fill/meshMotion";
import type { MeshGradient, Rgba } from "../../../editor/model/types";

const rgb = (r: number, g: number, b: number): Rgba => ({ r, g, b, a: 1 });

/** Una mancha: color, centro (x, y), tamaño e intensidad. */
type BlobSpec = [
  color: Rgba,
  x: number,
  y: number,
  size: number,
  intensity: number,
];

const mesh = (base: Rgba, blobs: BlobSpec[], grain: number): MeshGradient => ({
  base,
  blobs: blobs.map(([color, x, y, size, intensity], index) => ({
    id: `mancha-${index}`,
    color,
    center: { x, y },
    size,
    intensity,
    ...defaultBlobMotion(index),
  })),
  blur: GAUSSIAN_BLUR,
  grain,
  motion: STILL_MOTION,
});

export interface MeshPreset {
  id: string;
  label: string;
  mesh: MeshGradient;
}

export const MESH_PRESETS: readonly MeshPreset[] = [
  {
    id: "bosque",
    label: "Bosque",
    // El ejemplo C-canvas-2d. Allí el radio r es el de la campana (σ = 0,6 · r);
    // aquí el tamaño es donde queda a la mitad: r · 0,6 · √(2 ln 2) ≈ 0,706 · r.
    // Los centros que se salían un poco del documento quedan en el borde.
    mesh: mesh(
      rgb(0, 36, 27),
      [
        [rgb(0, 64, 47), 0, 0.3, 0.212, 0.9],
        [rgb(0, 58, 40), 1, 0, 0.212, 0.7],
        [rgb(0, 61, 44), 0.5, 0.8, 0.226, 0.7],
        [rgb(0, 128, 86), 1, 0.55, 0.24, 1],
        [rgb(0, 128, 96), 0.38, 1, 0.177, 1],
        [rgb(1, 14, 10), 0.4, 0.08, 0.212, 0.95],
        [rgb(0, 26, 19), 0.73, 1, 0.092, 0.9],
      ],
      0.4
    ),
  },
  {
    id: "aurora",
    label: "Aurora",
    mesh: mesh(
      rgb(8, 12, 38),
      [
        [rgb(0, 212, 170), 0.15, 0.25, 0.2, 0.9],
        [rgb(124, 58, 237), 0.85, 0.15, 0.22, 0.9],
        [rgb(236, 72, 153), 0.7, 0.85, 0.2, 0.8],
        [rgb(37, 99, 235), 0.2, 0.85, 0.18, 0.85],
      ],
      0.3
    ),
  },
  {
    id: "atardecer-manchas",
    label: "Atardecer",
    mesh: mesh(
      rgb(255, 196, 140),
      [
        [rgb(255, 94, 98), 0.1, 0.15, 0.24, 1],
        [rgb(255, 140, 66), 0.9, 0.3, 0.2, 0.9],
        [rgb(155, 81, 224), 0.6, 1, 0.24, 0.8],
        [rgb(255, 222, 173), 0.35, 0.6, 0.16, 0.8],
      ],
      0.2
    ),
  },
  {
    id: "algodon",
    label: "Algodón",
    mesh: mesh(
      rgb(250, 245, 255),
      [
        [rgb(196, 181, 253), 0.15, 0.2, 0.22, 0.9],
        [rgb(251, 207, 232), 0.85, 0.15, 0.22, 0.9],
        [rgb(165, 243, 252), 0.8, 0.85, 0.22, 0.85],
        [rgb(254, 240, 138), 0.15, 0.9, 0.18, 0.7],
      ],
      0
    ),
  },
  {
    id: "oceano-manchas",
    label: "Océano",
    mesh: mesh(
      rgb(2, 40, 64),
      [
        [rgb(14, 165, 233), 0.1, 0.1, 0.22, 0.9],
        [rgb(45, 212, 191), 0.9, 0.45, 0.2, 0.8],
        [rgb(3, 105, 161), 0.4, 0.95, 0.24, 0.9],
        [rgb(186, 230, 253), 0.6, 0.3, 0.12, 0.6],
      ],
      0.3
    ),
  },
  {
    id: "brasas",
    label: "Brasas",
    mesh: mesh(
      rgb(24, 6, 6),
      [
        [rgb(220, 38, 38), 0.25, 0.85, 0.22, 1],
        [rgb(249, 115, 22), 0.75, 0.75, 0.18, 0.9],
        [rgb(250, 204, 21), 0.5, 1, 0.14, 0.8],
        [rgb(127, 29, 29), 0.85, 0.15, 0.22, 0.7],
      ],
      0.3
    ),
  },
  {
    id: "neon",
    label: "Neón",
    mesh: mesh(
      rgb(10, 4, 24),
      [
        [rgb(255, 0, 153), 0.2, 0.3, 0.18, 1],
        [rgb(0, 229, 255), 0.8, 0.7, 0.18, 1],
        [rgb(124, 58, 237), 0.6, 0.15, 0.16, 0.9],
        [rgb(255, 214, 0), 0.25, 0.85, 0.1, 0.8],
      ],
      0.3
    ),
  },
  {
    id: "melocoton",
    label: "Melocotón",
    mesh: mesh(
      rgb(255, 236, 222),
      [
        [rgb(255, 179, 153), 0.2, 0.2, 0.24, 0.9],
        [rgb(255, 214, 165), 0.85, 0.4, 0.22, 0.9],
        [rgb(255, 138, 128), 0.4, 0.9, 0.2, 0.7],
        [rgb(250, 208, 196), 0.75, 0.1, 0.16, 0.8],
      ],
      0
    ),
  },
  {
    id: "menta-manchas",
    label: "Menta",
    mesh: mesh(
      rgb(232, 255, 245),
      [
        [rgb(52, 211, 153), 0.15, 0.8, 0.24, 0.8],
        [rgb(110, 231, 183), 0.85, 0.2, 0.22, 0.9],
        [rgb(153, 246, 228), 0.6, 0.6, 0.18, 0.8],
        [rgb(190, 242, 100), 0.2, 0.15, 0.16, 0.6],
      ],
      0
    ),
  },
  {
    id: "noche-manchas",
    label: "Noche",
    mesh: mesh(
      rgb(3, 7, 18),
      [
        [rgb(30, 58, 138), 0.2, 0.2, 0.26, 0.9],
        [rgb(88, 28, 135), 0.85, 0.6, 0.24, 0.8],
        [rgb(15, 23, 42), 0.5, 0.5, 0.2, 0.6],
        [rgb(56, 189, 248), 0.75, 0.95, 0.1, 0.5],
      ],
      0.3
    ),
  },
];

/** Con lo que empiezan las manchas, y a lo que vuelve «Restablecer» sin preset elegido. */
export const DEFAULT_MESH = MESH_PRESETS[0].mesh;
