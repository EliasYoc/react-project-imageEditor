import type {
  ColorStop,
  Gradient,
  GradientType,
  Rgba,
} from "../../model/types";

const rgba = (r: number, g: number, b: number, a = 1): Rgba => ({ r, g, b, a });

const stops = (...colors: [Rgba, number][]): ColorStop[] =>
  colors.map(([color, offset], index) => ({
    id: `stop-${index}`,
    color,
    offset,
  }));

const gradient = (
  type: GradientType,
  angle: number,
  colorStops: ColorStop[]
): Gradient => ({
  type,
  angle,
  center: { x: 0.5, y: 0.5 },
  stops: colorStops,
});

export interface GradientPreset {
  id: string;
  label: string;
  gradient: Gradient;
}

export const GRADIENT_PRESETS: readonly GradientPreset[] = [
  {
    id: "clasico",
    label: "Clásico",
    // El degradado por defecto de la versión anterior de la app.
    gradient: gradient(
      "linear",
      180,
      stops([rgba(52, 201, 100), 0.1], [rgba(97, 29, 173), 0.7])
    ),
  },
  {
    id: "atardecer",
    label: "Atardecer",
    gradient: gradient(
      "linear",
      135,
      stops([rgba(255, 126, 95), 0], [rgba(254, 180, 123), 1])
    ),
  },
  {
    id: "oceano",
    label: "Océano",
    gradient: gradient(
      "linear",
      180,
      stops([rgba(33, 147, 176), 0], [rgba(109, 213, 237), 1])
    ),
  },
  {
    id: "lavanda",
    label: "Lavanda",
    gradient: gradient(
      "linear",
      135,
      stops([rgba(142, 45, 226), 0], [rgba(74, 0, 224), 1])
    ),
  },
  {
    id: "menta",
    label: "Menta",
    gradient: gradient(
      "linear",
      135,
      stops([rgba(17, 153, 142), 0], [rgba(56, 239, 125), 1])
    ),
  },
  {
    id: "noche",
    label: "Noche",
    gradient: gradient(
      "linear",
      180,
      stops(
        [rgba(15, 32, 39), 0],
        [rgba(32, 58, 67), 0.5],
        [rgba(44, 83, 100), 1]
      )
    ),
  },
  {
    id: "fuego",
    label: "Fuego",
    gradient: gradient(
      "radial",
      0,
      stops([rgba(245, 175, 25), 0], [rgba(241, 39, 17), 1])
    ),
  },
  {
    id: "vineta",
    label: "Viñeta",
    // Oscurece los bordes: pensado para ponerlo sobre una foto.
    gradient: gradient(
      "radial",
      0,
      stops([rgba(0, 0, 0, 0), 0.45], [rgba(0, 0, 0, 0.75), 1])
    ),
  },
  {
    id: "arcoiris",
    label: "Arcoíris",
    gradient: gradient(
      "conic",
      0,
      stops(
        [rgba(255, 0, 0), 0],
        [rgba(255, 255, 0), 1 / 6],
        [rgba(0, 255, 0), 2 / 6],
        [rgba(0, 255, 255), 3 / 6],
        [rgba(0, 0, 255), 4 / 6],
        [rgba(255, 0, 255), 5 / 6],
        [rgba(255, 0, 0), 1]
      )
    ),
  },
  {
    id: "duotono",
    label: "Dúo",
    gradient: gradient(
      "conic",
      45,
      stops(
        [rgba(255, 94, 98), 0],
        [rgba(255, 153, 102), 0.5],
        [rgba(255, 94, 98), 1]
      )
    ),
  },
  {
    id: "rayos",
    label: "Rayos",
    // Los rayos de un cómic: dos colores sin mezclar, doce veces.
    gradient: {
      ...gradient(
        "conic",
        0,
        stops([rgba(255, 214, 0), 0.25], [rgba(255, 140, 0), 0.75])
      ),
      repetitions: 12,
      hasHardEdges: true,
    },
  },
  {
    id: "metal",
    label: "Metal",
    // Brillos y sombras alternos, como un botón de metal o un CD.
    gradient: gradient(
      "conic",
      0,
      stops(
        [rgba(200, 200, 200), 0],
        [rgba(130, 130, 130), 0.125],
        [rgba(245, 245, 245), 0.25],
        [rgba(115, 115, 115), 0.4],
        [rgba(230, 230, 230), 0.55],
        [rgba(130, 130, 130), 0.7],
        [rgba(240, 240, 240), 0.85],
        [rgba(200, 200, 200), 1]
      )
    ),
  },
  {
    id: "holografico",
    label: "Holográfico",
    // El primer y el último color son el mismo: las dos vueltas no tienen corte.
    gradient: {
      ...gradient(
        "conic",
        30,
        stops(
          [rgba(255, 175, 204), 0],
          [rgba(205, 180, 255), 0.2],
          [rgba(162, 210, 255), 0.4],
          [rgba(178, 247, 239), 0.6],
          [rgba(255, 241, 173), 0.8],
          [rgba(255, 175, 204), 1]
        )
      ),
      repetitions: 2,
    },
  },
  {
    id: "remolino",
    label: "Remolino",
    // De oscuro a claro y otra vez oscuro de golpe: aspas que giran.
    gradient: {
      ...gradient(
        "conic",
        0,
        stops([rgba(20, 30, 90), 0], [rgba(0, 200, 255), 1])
      ),
      repetitions: 4,
    },
  },
  {
    id: "tarta",
    label: "Tarta",
    // Un gráfico de tarta: cuatro cuartos de color, cada parada en el medio
    // del suyo.
    gradient: {
      ...gradient(
        "conic",
        0,
        stops(
          [rgba(255, 107, 107), 0.125],
          [rgba(255, 217, 61), 0.375],
          [rgba(107, 203, 119), 0.625],
          [rgba(77, 150, 255), 0.875]
        )
      ),
      hasHardEdges: true,
    },
  },
];

export const COLOR_PRESETS: readonly Rgba[] = [
  rgba(255, 255, 255),
  rgba(244, 244, 244),
  rgba(0, 0, 0),
  rgba(255, 59, 96),
  rgba(255, 204, 0),
  rgba(52, 199, 89),
  rgba(0, 122, 255),
  rgba(175, 82, 222),
];

const firstPresetOf = (type: GradientType): Gradient => {
  const preset = GRADIENT_PRESETS.find((each) => each.gradient.type === type);
  if (!preset) throw new Error(`No hay ningún preset de tipo ${type}`);
  return preset.gradient;
};

/**
 * Con lo que empieza cada forma de degradado, y a lo que vuelve
 * «Restablecer»: su primer preset (en el radial, óvalo; en el cónico, sin
 * repeticiones, espejo ni bordes duros).
 */
export const DEFAULT_GRADIENTS: Record<GradientType, Gradient> = {
  linear: firstPresetOf("linear"),
  radial: firstPresetOf("radial"),
  conic: firstPresetOf("conic"),
};
