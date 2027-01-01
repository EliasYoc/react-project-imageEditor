import type { CSSProperties } from "react";

/**
 * Dónde van los bordes de fuera de las dos asas, desde cada lado de la barra:
 * `--frame-left` y `--frame-right`. `from` y `to` van de 0 a 1 en el video,
 * que ocupa la barra menos un asa a cada lado (`--track-width`): así, sin
 * recortar, las asas no lo tapan.
 */
export const framePosition = (from: number, to: number) =>
  ({
    "--frame-left": `calc(${from} * var(--track-width))`,
    "--frame-right": `calc(${1 - to} * var(--track-width))`,
  }) as CSSProperties;
