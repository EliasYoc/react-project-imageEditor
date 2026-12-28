import type { WeatherDesign } from "../../model/types";

/** Los diseños en el orden del panel; tocar el sticker pasa al siguiente. */
export const WEATHER_DESIGNS: readonly WeatherDesign[] = [
  "sunny",
  "partlyCloudy",
  "cloudy",
  "rain",
  "storm",
  "snow",
  "fog",
  "night",
];

interface WeatherLook {
  /** El color de la temperatura: blanco, o oscuro sobre las escenas claras. */
  ink: string;
  /** Si la temperatura lleva sombra (la blanca, para leerse mejor). */
  hasInkShadow: boolean;
  /** El fondo del diseño sencillo (sin WebGL). */
  flat: string;
  /**
   * El icono del diseño sencillo: los trazos de su icono de lucide (ISC, en
   * una caja de 24 × 24), con `Path2D`.
   */
  icon: readonly string[];
  /** El momento de la escena que se ve con «Quieto» (en Tormenta, el relámpago). */
  stillSeconds: number;
}

const CLOUD_OPEN = "M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242";
const WHITE = "#ffffff";

/** Cómo se ve cada diseño, además de su escena (`weatherShader`). */
export const WEATHER_LOOKS: Record<WeatherDesign, WeatherLook> = {
  sunny: {
    ink: WHITE,
    hasInkShadow: true,
    flat: "#e5662c",
    icon: [
      "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
      "M12 2v2",
      "M12 20v2",
      "m4.93 4.93 1.41 1.41",
      "m17.66 17.66 1.41 1.41",
      "M2 12h2",
      "M20 12h2",
      "m6.34 17.66-1.41 1.41",
      "m19.07 4.93-1.41 1.41",
    ],
    stillSeconds: 1.5,
  },
  partlyCloudy: {
    ink: WHITE,
    hasInkShadow: true,
    flat: "#3a86d6",
    icon: [
      "M12 2v2",
      "m4.93 4.93 1.41 1.41",
      "M20 12h2",
      "m19.07 4.93-1.41 1.41",
      "M15.947 12.65a4 4 0 0 0-5.925-4.128",
      "M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z",
    ],
    stillSeconds: 0,
  },
  cloudy: {
    ink: WHITE,
    hasInkShadow: true,
    flat: "#66778c",
    icon: ["M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"],
    stillSeconds: 0,
  },
  rain: {
    ink: WHITE,
    hasInkShadow: true,
    flat: "#3a4e6c",
    icon: [CLOUD_OPEN, "M16 14v6", "M8 14v6", "M12 16v6"],
    stillSeconds: 1.3,
  },
  storm: {
    ink: WHITE,
    hasInkShadow: true,
    flat: "#3a2f5c",
    icon: [
      "M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973",
      "m13 12-3 5h4l-3 5",
    ],
    // Justo al empezar el destello (cada 4,5 s, en el 0,8; ver `flash`).
    stillSeconds: 0.84,
  },
  snow: {
    ink: "#1d3a5c",
    hasInkShadow: false,
    flat: "#dce8f6",
    icon: [
      "M2 12h20",
      "M12 2v20",
      "m20 16-4-4 4-4",
      "m4 8 4 4-4 4",
      "m16 4-4 4-4-4",
      "m8 20 4-4 4 4",
    ],
    stillSeconds: 3,
  },
  fog: {
    ink: "#262d36",
    hasInkShadow: false,
    flat: "#c9cfd6",
    icon: [CLOUD_OPEN, "M16 17H7", "M17 21H9"],
    stillSeconds: 0,
  },
  night: {
    ink: WHITE,
    hasInkShadow: true,
    flat: "#141b45",
    icon: ["M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"],
    stillSeconds: 20,
  },
};
