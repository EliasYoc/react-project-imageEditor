import type { Rgba } from "../../../editor/model/types";

/** El botón fijo de la fila de colores, que abre el selector completo. */
export const MORE_COLORS_LABEL = "Más colores";

const rgb = (r: number, g: number, b: number): Rgba => ({ r, g, b, a: 1 });

/**
 * Los colores de la fila de «Color principal». Llevan también los rápidos del
 * selector (`COLOR_PRESETS`): si se elige ahí uno, la fila lo marca.
 */
export const MAIN_COLORS: readonly { name: string; color: Rgba }[] = [
  { name: "Blanco", color: rgb(255, 255, 255) },
  { name: "Gris claro", color: rgb(244, 244, 244) },
  { name: "Negro", color: rgb(0, 0, 0) },
  { name: "Rojo", color: rgb(255, 59, 96) },
  { name: "Naranja", color: rgb(255, 132, 0) },
  { name: "Amarillo", color: rgb(255, 204, 0) },
  { name: "Verde", color: rgb(52, 199, 89) },
  { name: "Turquesa", color: rgb(0, 190, 190) },
  { name: "Azul", color: rgb(0, 122, 255) },
  { name: "Morado", color: rgb(175, 82, 222) },
  { name: "Rosa", color: rgb(255, 120, 180) },
  { name: "Vino", color: rgb(130, 20, 50) },
  { name: "Café", color: rgb(122, 74, 42) },
  { name: "Bosque", color: rgb(24, 92, 60) },
  { name: "Azul marino", color: rgb(20, 40, 110) },
  { name: "Gris", color: rgb(110, 110, 115) },
];
