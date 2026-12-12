import type {
  BokehColors,
  CloudPosition,
  PhotoFilter,
  PhotoFilterId,
} from "../../model/types";

/** Lo que el shader necesita de un filtro (ver `shader.ts`). */
export interface FilterShaderParams {
  /** Qué filtro pinta: el número de su rama en el shader. */
  mode: number;
  /**
   * El ajuste principal, de 0 a 1 (en Burbujas, cuántas hay; en Luces
   * difusas, la parte de los huecos con luz).
   */
  amount: number;
  /** Los ajustes propios del filtro, en el orden en que los lee su rama. */
  options: [number, number, number, number];
}

/** El número de la rama de cada filtro en el shader. */
export const SHADER_MODES: Record<PhotoFilterId, number> = {
  drawing: 1,
  pencil: 2,
  retro: 3,
  tv: 4,
  stainedGlass: 5,
  fisheye: 6,
  wet: 7,
  bubbles: 8,
  bokeh: 9,
  rain: 10,
  clouds: 11,
};

/**
 * La rama del primer paso de Nubes, que pinta solo las nubes en una textura
 * pequeña (ver `paintCloudLayers`). No es un filtro: un número lejos de
 * los suyos.
 */
export const CLOUD_LAYERS_MODE = 99;

/**
 * Cómo le llega al shader por dónde pasan las nubes (`options.w` en
 * `clouds`): la rama compara con estos mismos números.
 */
export const CLOUD_POSITION_CODES: Record<CloudPosition, number> = {
  top: 0,
  bottom: 1,
  both: 2,
};

/**
 * El ancho de la imagen en las unidades del shader: los tamaños (grosor de
 * la tinta, radio de una burbuja…) se miden en píxeles de una imagen de este
 * ancho, y así se ven igual en el lienzo, al exportar y en las miniaturas.
 */
export const FILTER_UNIT_WIDTH = 1200;

/**
 * Cuántas burbujas puede haber como mucho: el tope del slider y el tamaño
 * del array del shader. Cada una es un vec4 de uniforms en el fragment
 * shader; WebGL 1 garantiza pocos (16), pero los navegadores dan 64 o más.
 */
export const MAX_BUBBLES = 25;

/**
 * En «Luces difusas», la parte de las celdas del shader que tienen luz con
 * la Cantidad al 100 %. Con todas encendidas había demasiadas luces.
 */
export const BOKEH_MAX_CELL_SHARE = 0.4;

/** Cuántos colores tiene «Luces difusas», como el tipo `BokehColors`. */
export const BOKEH_COLOR_COUNT = 4;

/**
 * Los colores de «Luces difusas» para el uniform `bokehColors` del shader:
 * rojo, verde y azul de cada uno, de 0 a 1, seguidos.
 */
export const toBokehColorUniform = (colors: BokehColors) =>
  new Float32Array(
    colors.flatMap(({ r, g, b }) => [r / 255, g / 255, b / 255])
  );

/** Una casilla, como número para el shader. */
const flag = (isOn: boolean) => (isOn ? 1 : 0);

/**
 * Pasa los ajustes del filtro a los uniforms del shader. Los tonos van
 * como el número de pasos entre el negro y el color lleno (un tono menos).
 */
const shaderValues = (
  filter: PhotoFilter
): Omit<FilterShaderParams, "mode"> => {
  switch (filter.id) {
    case "drawing": {
      const { inkWidth, colorLevels, detail } = filter.settings;
      return { amount: inkWidth, options: [colorLevels - 1, detail, 0, 0] };
    }
    case "pencil": {
      const { graphite, hatchSpacing, color } = filter.settings;
      return { amount: graphite, options: [hatchSpacing, color, 0, 0] };
    }
    case "retro": {
      const { pixelSize, colorLevels, hasDither, hasGrid } = filter.settings;
      return {
        amount: pixelSize,
        options: [colorLevels - 1, flag(hasDither), flag(hasGrid), 0],
      };
    }
    case "tv": {
      const { interference, curvature, isBlackAndWhite } = filter.settings;
      return {
        amount: interference,
        options: [curvature, flag(isBlackAndWhite), 0, 0],
      };
    }
    case "stainedGlass": {
      const { glassSize, leadWidth, flicker } = filter.settings;
      return { amount: glassSize, options: [leadWidth, flicker, 0, 0] };
    }
    case "fisheye": {
      const { curvature, vignette, aberration } = filter.settings;
      return { amount: curvature, options: [vignette, aberration, 0, 0] };
    }
    case "wet": {
      const { waveStrength, highlights, hasDrops, isCold } = filter.settings;
      return {
        amount: waveStrength,
        options: [highlights, flag(hasDrops), flag(isCold), 0],
      };
    }
    // Dónde está cada burbuja va aparte, en `placeBubbles`.
    case "bubbles":
      return { amount: filter.settings.count, options: [0, 0, 0, 0] };
    case "bokeh": {
      const { density, size, glowSpeed, blur, darkening } = filter.settings;
      return {
        amount: density * BOKEH_MAX_CELL_SHARE,
        options: [size, glowSpeed, blur, darkening],
      };
    }
    case "rain": {
      const { density, speed, wind, darkening, hasLightning } = filter.settings;
      return {
        amount: density,
        options: [speed, wind, darkening, flag(hasLightning)],
      };
    }
    case "clouds": {
      const { density, speed, wind, storm, position } = filter.settings;
      return {
        amount: density,
        options: [speed, wind, storm, CLOUD_POSITION_CODES[position]],
      };
    }
  }
};

export const toShaderParams = (filter: PhotoFilter): FilterShaderParams => ({
  mode: SHADER_MODES[filter.id],
  ...shaderValues(filter),
});
