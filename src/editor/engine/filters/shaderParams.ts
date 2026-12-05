import type { PhotoFilter, PhotoFilterId } from "../../model/types";

/** Lo que el shader necesita de un filtro (ver `shader.ts`). */
export interface FilterShaderParams {
  /** Qué filtro pinta: el número de su rama en el shader. */
  mode: number;
  /** El ajuste principal, de 0 a 1. */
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
};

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
  }
};

export const toShaderParams = (filter: PhotoFilter): FilterShaderParams => ({
  mode: SHADER_MODES[filter.id],
  ...shaderValues(filter),
});
