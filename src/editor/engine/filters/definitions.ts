import { isDeepEqual } from "../../../lib/isDeepEqual";
import type {
  BokehColors,
  CloudPosition,
  PhotoFilter,
  PhotoFilterId,
  PhotoFilterSettings,
  Rgba,
} from "../../model/types";
import { MAX_BUBBLES } from "./shaderParams";

/** Las opciones de un ajuste con varias excluyentes: su valor y su texto. */
type ChoiceOptions<Value extends string> = Readonly<Record<Value, string>>;

/**
 * Cómo se muestra un slider: una proporción entre `min` y `max` en %
 * (`percent`), un número entero entre `min` y `max` (`count`), uno de los
 * `steps`, como «×1.5» (`multiplier`), o una proporción hacia un lado, en %:
 * negativa a la izquierda y positiva a la derecha (`direction`).
 */
export type SliderRange =
  | { unit: "percent"; min: number; max: number }
  | { unit: "count"; min: number; max: number }
  | { unit: "multiplier"; steps: readonly number[] }
  | { unit: "direction"; min: number; max: number };

/**
 * Cómo se muestran las opciones de un ajuste por niveles: en % (`percent`)
 * o en % hacia un lado (`direction`), como en su slider.
 */
export type LevelUnit = "percent" | "direction";

/** El control de un ajuste de cualquier filtro. */
export type FilterControl =
  | { kind: "slider"; key: string; label: string; range: SliderRange }
  | {
      kind: "levels";
      key: string;
      label: string;
      unit: LevelUnit;
      values: readonly number[];
    }
  | { kind: "checkbox"; key: string; label: string }
  | { kind: "colors"; key: string; label: string }
  | {
      kind: "choice";
      key: string;
      label: string;
      options: ChoiceOptions<string>;
    };

/**
 * El valor de un ajuste: un número, un sí/no, una de varias opciones o una
 * lista de colores.
 */
export type SettingValue = number | boolean | string | readonly Rgba[];

/**
 * Los controles de unos ajustes: un slider o unos niveles (`levels`: unas
 * opciones con unos pocos valores, de menor a mayor; el primero y el último
 * son el mínimo y el máximo) para cada número, una casilla
 * para cada sí/no, unas opciones para cada texto (con el de cada valor: el
 * compilador avisa si falta uno) y una fila de muestras para cada lista de
 * colores, con las claves de esos ajustes.
 */
type ControlOf<Settings> = {
  [Key in keyof Settings & string]: Settings[Key] extends boolean
    ? { kind: "checkbox"; key: Key; label: string }
    : Settings[Key] extends readonly Rgba[]
      ? { kind: "colors"; key: Key; label: string }
      : Settings[Key] extends string
        ? {
            kind: "choice";
            key: Key;
            label: string;
            options: ChoiceOptions<Settings[Key]>;
          }
        : | { kind: "slider"; key: Key; label: string; range: SliderRange }
          | {
              kind: "levels";
              key: Key;
              label: string;
              unit: LevelUnit;
              values: readonly number[];
            };
}[keyof Settings & string];

interface FilterDefinition<Id extends PhotoFilterId> {
  name: string;
  /** Cómo funciona, para quien tenga curiosidad. */
  description: string;
  /** Los ajustes al elegirlo y al restablecerlo. */
  defaults: PhotoFilterSettings[Id];
  /**
   * Si se puede fundir con la foto original («Modo de fusión»). En «Ojo de
   * pez» no: la foto deformada sobre la original no da nada útil.
   */
  hasBlendMode: boolean;
  /** En el orden del panel: el primero es el ajuste principal. */
  controls: readonly ControlOf<PhotoFilterSettings[Id]>[];
}

const PERCENT: SliderRange = { unit: "percent", min: 0, max: 1 };

/** Los tamaños de «Burbujas», que multiplican el de cada burbuja. */
const BUBBLE_SIZES = [1, 1.2, 1.5, 1.8, 2, 2.2, 2.5, 2.8, 3];

/**
 * Los tamaños de «Luces difusas». No pasan de ×2: con más, una luz
 * saldría de las celdas que mira el shader y se vería cortada.
 */
const BOKEH_SIZES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

/**
 * Los colores de partida de «Luces difusas», medidos en el video de
 * ejemplo: verde, magenta, azul y rojo.
 */
const BOKEH_COLORS: BokehColors = [
  { r: 20, g: 235, b: 150, a: 1 },
  { r: 227, g: 82, b: 240, a: 1 },
  { r: 33, g: 46, b: 212, a: 1 },
  { r: 214, g: 56, b: 105, a: 1 },
];

/** Por dónde pasan las nubes, en el orden del panel. */
const CLOUD_POSITIONS: ChoiceOptions<CloudPosition> = {
  top: "Arriba",
  bottom: "Abajo",
  both: "Arriba y abajo",
};

/**
 * Los filtros de foto, en el orden de la rejilla y de las teclas 1 a 9 y 0
 * (Nubes, el 11.º, ya no tiene tecla). Con los ajustes de partida se ven
 * como en el ejemplo del que salen; los demás ajustes (tonos, rayado,
 * tramado…), Burbujas, Luces difusas, Lluvia y Nubes son nuevos.
 */
export const PHOTO_FILTERS: {
  [Id in PhotoFilterId]: FilterDefinition<Id>;
} = {
  drawing: {
    name: "Dibujo",
    description:
      "Un operador Sobel mide cuánto cambia el brillo entre píxeles vecinos y traza esos bordes en tinta oscura. Además se simplifican los colores a pocos tonos (posterizado), como en una caricatura.",
    hasBlendMode: true,
    defaults: { inkWidth: 0.7, colorLevels: 7, detail: 0.5 },
    controls: [
      {
        kind: "slider",
        key: "inkWidth",
        label: "Grosor de tinta",
        range: PERCENT,
      },
      {
        kind: "slider",
        key: "colorLevels",
        label: "Tonos",
        range: { unit: "count", min: 2, max: 12 },
      },
      { kind: "slider", key: "detail", label: "Detalle", range: PERCENT },
    ],
  },
  pencil: {
    name: "Lápiz",
    description:
      "Pasa a escala de grises, convierte los bordes en trazos de grafito y sombrea con rayado: una capa diagonal en tonos medios, cruzada en sombras y una tercera en lo más oscuro, todo sobre textura de papel.",
    hasBlendMode: true,
    defaults: { graphite: 0.6, hatchSpacing: 0.5, color: 0 },
    controls: [
      {
        kind: "slider",
        key: "graphite",
        label: "Cantidad de grafito",
        range: PERCENT,
      },
      {
        kind: "slider",
        key: "hatchSpacing",
        label: "Separación del rayado",
        range: PERCENT,
      },
      { kind: "slider", key: "color", label: "Color", range: PERCENT },
    ],
  },
  retro: {
    name: "Retro",
    description:
      "Agrupa la imagen en bloques, reduce cada canal a unos pocos niveles y reparte el error con un tramado Bayer de 4×4. De ahí sale el patrón de puntitos de las consolas viejas.",
    hasBlendMode: true,
    defaults: {
      pixelSize: 0.45,
      colorLevels: 6,
      hasDither: true,
      hasGrid: true,
    },
    controls: [
      {
        kind: "slider",
        key: "pixelSize",
        label: "Tamaño de píxel",
        range: PERCENT,
      },
      {
        kind: "slider",
        key: "colorLevels",
        label: "Tonos",
        range: { unit: "count", min: 2, max: 8 },
      },
      { kind: "checkbox", key: "hasDither", label: "Tramado" },
      { kind: "checkbox", key: "hasGrid", label: "Rejilla" },
    ],
  },
  tv: {
    name: "Tele",
    description:
      "Curva la pantalla, separa los canales rojo y azul, añade líneas de barrido, imagen fantasma, ruido que cambia en cada cuadro, una franja que rueda, temblor por línea y cortes ocasionales.",
    hasBlendMode: true,
    defaults: { interference: 0.75, curvature: 0.75, isBlackAndWhite: false },
    controls: [
      {
        kind: "slider",
        key: "interference",
        label: "Interferencia",
        range: { unit: "percent", min: 0.15, max: 1 },
      },
      { kind: "slider", key: "curvature", label: "Curvatura", range: PERCENT },
      { kind: "checkbox", key: "isBlackAndWhite", label: "Blanco y negro" },
    ],
  },
  stainedGlass: {
    name: "Vidriera de colores",
    description:
      "Divide la imagen en celdas Voronoi, pinta cada una con el color de su centro y oscurece las juntas como si fueran de plomo. Cada vidrio tiene su propio tono y la luz titila suavemente.",
    hasBlendMode: true,
    defaults: { glassSize: 0.45, leadWidth: 0.5, flicker: 0.5 },
    controls: [
      {
        kind: "slider",
        key: "glassSize",
        label: "Tamaño de vidrio",
        range: PERCENT,
      },
      {
        kind: "slider",
        key: "leadWidth",
        label: "Grosor del plomo",
        range: PERCENT,
      },
      {
        kind: "slider",
        key: "flicker",
        label: "Titileo",
        range: { unit: "percent", min: 0.3, max: 1 },
      },
    ],
  },
  fisheye: {
    name: "Ojo de pez",
    description:
      "Una distorsión radial amplía el centro y comprime la orilla. Luego recorta en elipse, separa un poco los colores hacia el borde y oscurece las esquinas como un lente gran angular.",
    defaults: { curvature: 0.6, vignette: 0.55, aberration: 0.5 },
    hasBlendMode: false,
    controls: [
      { kind: "slider", key: "curvature", label: "Curvatura", range: PERCENT },
      { kind: "slider", key: "vignette", label: "Viñeta", range: PERCENT },
      {
        kind: "slider",
        key: "aberration",
        label: "Aberración de color",
        range: PERCENT,
      },
    ],
  },
  wet: {
    name: "Mojado",
    description:
      "Desplaza los píxeles con seis ondas senoidales cruzadas y tres anillos que nacen en puntos al azar. La pendiente de las ondas genera reflejos de luz y un tinte frío.",
    hasBlendMode: true,
    defaults: {
      waveStrength: 0.6,
      highlights: 0.5,
      hasDrops: true,
      isCold: true,
    },
    controls: [
      {
        kind: "slider",
        key: "waveStrength",
        label: "Fuerza de las ondas",
        range: { unit: "percent", min: 0.15, max: 1 },
      },
      { kind: "slider", key: "highlights", label: "Reflejos", range: PERCENT },
      { kind: "checkbox", key: "hasDrops", label: "Gotas" },
      { kind: "checkbox", key: "isCold", label: "Tinte frío" },
    ],
  },
  bubbles: {
    name: "Burbujas",
    description:
      "Burbujas de jabón de tamaños al azar que suben balanceándose y, al salir, vuelven a entrar por el otro borde. Unas son transparentes y otras tornasol: la película brilla más en el borde y ahí dobla un poco la foto de detrás.",
    hasBlendMode: true,
    defaults: {
      count: 10,
      size: 1.5,
      speed: 1,
      swaySpeed: 0.8,
      canFall: false,
    },
    controls: [
      {
        kind: "slider",
        key: "count",
        label: "Cantidad",
        range: { unit: "count", min: 3, max: MAX_BUBBLES },
      },
      {
        kind: "slider",
        key: "size",
        label: "Tamaño",
        range: { unit: "multiplier", steps: BUBBLE_SIZES },
      },
      {
        kind: "slider",
        key: "speed",
        label: "Velocidad",
        range: { unit: "percent", min: 0.1, max: 2 },
      },
      {
        kind: "slider",
        key: "swaySpeed",
        label: "Velocidad del balanceo",
        range: { unit: "percent", min: 0, max: 0.8 },
      },
      { kind: "checkbox", key: "canFall", label: "Arriba y abajo" },
    ],
  },
  bokeh: {
    name: "Luces difusas",
    description:
      "Luces fuera de foco, como el bokeh de una cámara, en cuatro colores que se pueden cambiar (de partida, verde, magenta, azul y rojo). Son discos de tamaños al azar (los grandes, más tenues) que aclaran la foto como el modo «Trama» y brillan más donde se cruzan. No se mueven: cada una se apaga despacio y vuelve a encenderse a su ritmo.",
    hasBlendMode: true,
    defaults: {
      density: 0.7,
      size: 1,
      glowSpeed: 1,
      blur: 0.25,
      darkening: 0.4,
      colors: BOKEH_COLORS,
    },
    controls: [
      {
        kind: "slider",
        key: "density",
        label: "Cantidad",
        range: { unit: "percent", min: 0.1, max: 1 },
      },
      { kind: "colors", key: "colors", label: "Colores" },
      {
        kind: "slider",
        key: "size",
        label: "Tamaño",
        range: { unit: "multiplier", steps: BOKEH_SIZES },
      },
      {
        kind: "slider",
        key: "glowSpeed",
        label: "Velocidad del brillo",
        range: { unit: "percent", min: 0.1, max: 2 },
      },
      { kind: "slider", key: "blur", label: "Desenfoque", range: PERCENT },
      {
        kind: "slider",
        key: "darkening",
        label: "Oscurecer la foto",
        range: PERCENT,
      },
    ],
  },
  rain: {
    name: "Lluvia",
    description:
      "Gotas que caen en tres capas: las lejanas, cortas, finas y lentas; las cercanas, largas, rápidas y borrosas. Cada raya brilla más abajo, en la gota, y se apaga hacia arriba. Con viento caen en diagonal. La foto se oscurece y se enfría un poco, como en un día de lluvia, y con «Relámpagos», de vez en cuando, un destello la ilumina.",
    hasBlendMode: true,
    defaults: {
      density: 0.5,
      speed: 1,
      wind: 0,
      darkening: 0.3,
      hasLightning: false,
    },
    controls: [
      {
        kind: "slider",
        key: "density",
        label: "Cantidad",
        range: { unit: "percent", min: 0.1, max: 1 },
      },
      {
        kind: "slider",
        key: "speed",
        label: "Velocidad",
        range: { unit: "percent", min: 0.1, max: 2 },
      },
      {
        kind: "slider",
        key: "wind",
        label: "Viento",
        range: { unit: "direction", min: -1, max: 1 },
      },
      {
        kind: "slider",
        key: "darkening",
        label: "Oscurecer la foto",
        range: PERCENT,
      },
      { kind: "checkbox", key: "hasLightning", label: "Relámpagos" },
    ],
  },
  clouds: {
    name: "Nubes",
    description:
      "Cúmulos de algodón: cada nube es un grupo de bolas sobre una base plana, con los bordes deshilachados con ruido. Van en dos alturas: las del fondo, más pequeñas, lentas y algo transparentes; las de delante, más grandes y rápidas. Les da la luz desde arriba: por arriba son más blancas y cerca de la base, más grises. Pasan con el viento y, mientras, se hinchan y deshinchan un poco. Con «Tormenta» se vuelven grises oscuras y la foto se apaga un poco.",
    hasBlendMode: true,
    defaults: {
      density: 0.5,
      speed: 1,
      wind: 0.5,
      storm: 0,
      position: "top",
    },
    controls: [
      // Prueba: en Nubes, los números se eligen entre 5 niveles en vez de
      // con un slider. Van del mínimo al máximo que tenía su slider y
      // pasan por el valor de partida.
      {
        kind: "levels",
        key: "density",
        label: "Cantidad",
        unit: "percent",
        values: [0.1, 0.25, 0.5, 0.75, 1],
      },
      {
        kind: "levels",
        key: "speed",
        label: "Velocidad",
        unit: "percent",
        values: [0.1, 0.5, 1, 1.5, 2],
      },
      {
        kind: "levels",
        key: "wind",
        label: "Viento",
        unit: "direction",
        values: [-1, -0.5, 0, 0.5, 1],
      },
      {
        kind: "levels",
        key: "storm",
        label: "Tormenta",
        unit: "percent",
        values: [0, 0.25, 0.5, 0.75, 1],
      },
      {
        kind: "choice",
        key: "position",
        label: "Dónde pasan",
        options: CLOUD_POSITIONS,
      },
    ],
  },
};

/** Los filtros en orden (el de la tabla). */
export const PHOTO_FILTER_IDS = Object.keys(PHOTO_FILTERS) as PhotoFilterId[];

/*
 * Ayudas para leer y cambiar los ajustes de un filtro cualquiera por su
 * clave. TypeScript no puede ligar el id de un `PhotoFilter` con el tipo de
 * sus ajustes cuando el filtro es uno cualquiera: por eso hay un `as` en
 * cada una. Las claves salen siempre de `controlsOf` del mismo filtro.
 */

/** Un filtro con sus ajustes de partida. */
export const createPhotoFilter = (
  id: PhotoFilterId,
  pausedAt: number | null = null
) =>
  ({
    id,
    settings: { ...PHOTO_FILTERS[id].defaults },
    pausedAt,
  }) as PhotoFilter;

/** Los controles del filtro, en el orden del panel. */
export const controlsOf = (filter: PhotoFilter): readonly FilterControl[] =>
  PHOTO_FILTERS[filter.id].controls;

/** El valor de un ajuste del filtro. */
export const readSetting = (filter: PhotoFilter, key: string) => {
  const settings: Readonly<Record<string, SettingValue>> = filter.settings;
  return settings[key];
};

/** Si el filtro tiene sus ajustes de partida (restablecerlo no cambia nada). */
export const hasDefaultSettings = (filter: PhotoFilter) => {
  const defaults = createPhotoFilter(filter.id);
  return controlsOf(filter).every(({ key }) =>
    isDeepEqual(readSetting(filter, key), readSetting(defaults, key))
  );
};

/** El filtro con un ajuste cambiado. */
export const withSetting = (
  filter: PhotoFilter,
  key: string,
  value: SettingValue
) =>
  ({
    ...filter,
    settings: { ...filter.settings, [key]: value },
  }) as PhotoFilter;
