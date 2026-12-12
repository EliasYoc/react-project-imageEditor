import { describe, expect, it, vi } from "vitest";
import type { CloudPosition, PhotoFilter } from "../../model/types";
import { isFillAnimated } from "../fill/isFillAnimated";
import { isAnimatedFilter } from "./animatedFilters";
import { paintFill } from "../fill/paintFill";
import {
  PHOTO_FILTERS,
  PHOTO_FILTER_IDS,
  controlsOf,
  createPhotoFilter,
  hasDefaultSettings,
  readSetting,
  withSetting,
} from "./definitions";
import { paintFilterWithWebGl } from "./filterWebGl";
import {
  BOKEH_COLOR_COUNT,
  CLOUD_LAYERS_MODE,
  CLOUD_POSITION_CODES,
  BOKEH_MAX_CELL_SHARE,
  SHADER_MODES,
  toBokehColorUniform,
  toShaderParams,
} from "./shaderParams";

// En jsdom no hay WebGL: el pintor se sustituye y cada test dice qué pinta.
vi.mock("./filterWebGl", () => ({ paintFilterWithWebGl: vi.fn() }));

describe("catálogo de filtros", () => {
  it("cada ajuste tiene su control, del tipo de su valor y con el valor dentro del rango (o entre sus niveles)", () => {
    for (const id of PHOTO_FILTER_IDS) {
      const filter = createPhotoFilter(id);
      const controls = controlsOf(filter);
      expect(controls.map((control) => control.key).sort()).toEqual(
        Object.keys(PHOTO_FILTERS[id].defaults).sort()
      );
      for (const control of controls) {
        const value = readSetting(filter, control.key);
        if (control.kind === "checkbox") {
          expect(typeof value).toBe("boolean");
          continue;
        }
        if (control.kind === "colors") {
          expect(value).toHaveLength(BOKEH_COLOR_COUNT);
          continue;
        }
        if (control.kind === "choice") {
          expect(Object.keys(control.options)).toContain(value);
          continue;
        }
        expect(typeof value).toBe("number");
        // El valor de partida es una de las opciones, de menor a mayor.
        if (control.kind === "levels") {
          expect(control.values).toContain(value);
          expect(control.values.toSorted((a, b) => a - b)).toEqual(
            control.values
          );
          continue;
        }
        if (control.range.unit === "multiplier") {
          expect(control.range.steps).toContain(value);
          continue;
        }
        expect(value).toBeGreaterThanOrEqual(control.range.min);
        expect(value).toBeLessThanOrEqual(control.range.max);
      }
    }
  });

  it("un filtro nuevo no comparte los ajustes de partida", () => {
    const filter = createPhotoFilter("retro");
    const changed = withSetting(filter, "pixelSize", 0.9);
    expect(readSetting(changed, "pixelSize")).toBe(0.9);
    expect(readSetting(createPhotoFilter("retro"), "pixelSize")).toBe(0.45);
    expect(changed.pausedAt).toBeNull();
  });

  it("un color cambiado cuenta como ajuste cambiado, aunque sea otra lista con los mismos colores", () => {
    const filter = createPhotoFilter("bokeh");
    const colors = readSetting(filter, "colors");
    if (typeof colors !== "object") throw new Error("Sin colores");
    const white = { r: 255, g: 255, b: 255, a: 1 };

    const changed = withSetting(filter, "colors", [white, ...colors.slice(1)]);
    expect(hasDefaultSettings(changed)).toBe(false);
    // Otra lista con los colores de partida: Restablecer no tiene nada que hacer.
    const copy = withSetting(
      changed,
      "colors",
      colors.map((c) => ({ ...c }))
    );
    expect(hasDefaultSettings(copy)).toBe(true);
  });
});

describe("toShaderParams", () => {
  it("cada filtro tiene su propia rama del shader", () => {
    const modes = PHOTO_FILTER_IDS.map((id) => SHADER_MODES[id]);
    expect(new Set(modes).size).toBe(PHOTO_FILTER_IDS.length);
  });

  it("con los ajustes de partida, da las constantes del ejemplo", () => {
    const params = (id: PhotoFilter["id"]) =>
      toShaderParams(createPhotoFilter(id));
    // Dibujo posteriza en 6 pasos (`floor(c * 6. + .5) / 6.`).
    expect(params("drawing")).toMatchObject({
      amount: 0.7,
      options: [6, 0.5, 0, 0],
    });
    // Retro: 5 pasos, con tramado y rejilla.
    expect(params("retro")).toMatchObject({
      amount: 0.45,
      options: [5, 1, 1, 0],
    });
    // Tele: la curvatura de partida (0,75) es la del ejemplo con la
    // interferencia de partida (0,08 × 0,75).
    expect(params("tv")).toMatchObject({
      amount: 0.75,
      options: [0.75, 0, 0, 0],
    });
    expect(params("wet")).toMatchObject({
      amount: 0.6,
      options: [0.5, 1, 1, 0],
    });
  });

  it("Luces difusas pasa sus ajustes en el orden en que los lee su rama", () => {
    const filter: PhotoFilter = {
      id: "bokeh",
      settings: {
        density: 0.3,
        size: 1.5,
        glowSpeed: 2,
        blur: 0.8,
        darkening: 0.1,
        colors: PHOTO_FILTERS.bokeh.defaults.colors,
      },
      pausedAt: null,
    };
    expect(toShaderParams(filter)).toEqual({
      mode: SHADER_MODES.bokeh,
      // Al 100 %, solo una parte de las celdas tiene luz.
      amount: 0.3 * BOKEH_MAX_CELL_SHARE,
      options: [1.5, 2, 0.8, 0.1],
    });
  });

  it("Lluvia pasa sus ajustes en el orden en que los lee su rama", () => {
    const filter: PhotoFilter = {
      id: "rain",
      settings: {
        density: 0.3,
        speed: 1.5,
        wind: -0.4,
        darkening: 0.2,
        hasLightning: true,
      },
      pausedAt: null,
    };
    expect(toShaderParams(filter)).toEqual({
      mode: SHADER_MODES.rain,
      amount: 0.3,
      options: [1.5, -0.4, 0.2, 1],
    });
  });

  it("el primer paso de Nubes tiene una rama propia, que no es la de ningún filtro", () => {
    expect(Object.values(SHADER_MODES)).not.toContain(CLOUD_LAYERS_MODE);
  });

  it("Nubes pasa por dónde van con el número que espera su rama", () => {
    const at = (position: CloudPosition): PhotoFilter => ({
      id: "clouds",
      settings: { density: 0.7, speed: 1.2, wind: -0.3, storm: 0.4, position },
      pausedAt: null,
    });
    expect(toShaderParams(at("bottom"))).toEqual({
      mode: SHADER_MODES.clouds,
      amount: 0.7,
      options: [1.2, -0.3, 0.4, CLOUD_POSITION_CODES.bottom],
    });
    // Un número distinto para cada opción, o la rama las confundiría.
    const codes = (["top", "bottom", "both"] as const).map(
      (position) => toShaderParams(at(position)).options[3]
    );
    expect(new Set(codes).size).toBe(3);
  });

  it("los colores de Luces difusas van al shader de 0 a 1, seguidos", () => {
    const black = { r: 0, g: 0, b: 0, a: 1 };
    const uniform = toBokehColorUniform([
      { r: 255, g: 0, b: 51, a: 1 },
      black,
      black,
      { r: 0, g: 102, b: 255, a: 1 },
    ]);
    expect([...uniform]).toEqual(
      [1, 0, 0.2, 0, 0, 0, 0, 0, 0, 0, 0.4, 1].map((channel) =>
        expect.closeTo(channel, 6)
      )
    );
  });
});

describe("filtros animados", () => {
  const fillOf = (filter: PhotoFilter) => ({ kind: "filter" as const, filter });

  it("Tele, Vidriera, Mojado, Burbujas, Luces difusas, Lluvia y Nubes se mueven; en pausa, no", () => {
    expect(isFillAnimated(fillOf(createPhotoFilter("tv")))).toBe(true);
    expect(isFillAnimated(fillOf(createPhotoFilter("clouds")))).toBe(true);
    expect(isFillAnimated(fillOf(createPhotoFilter("rain")))).toBe(true);
    expect(isFillAnimated(fillOf(createPhotoFilter("bubbles")))).toBe(true);
    expect(isFillAnimated(fillOf(createPhotoFilter("bokeh")))).toBe(true);
    expect(isFillAnimated(fillOf(createPhotoFilter("bokeh", 2)))).toBe(false);
    expect(isFillAnimated(fillOf(createPhotoFilter("stainedGlass")))).toBe(
      true
    );
    expect(isFillAnimated(fillOf(createPhotoFilter("wet", 3)))).toBe(false);
    expect(isFillAnimated(fillOf(createPhotoFilter("retro")))).toBe(false);
  });
});

describe("paintFill con un filtro", () => {
  const photo = document.createElement("canvas");
  const size = { width: 40, height: 30 };
  const createContext = () => ({ drawImage: vi.fn() });

  it("pinta lo que devuelve WebGL, en el segundo en que se pausó si está en pausa", () => {
    const painted = document.createElement("canvas");
    vi.mocked(paintFilterWithWebGl).mockReturnValue(painted);
    const ctx = createContext();
    const filter = createPhotoFilter("tv", 4.5);
    paintFill(
      ctx as unknown as CanvasRenderingContext2D,
      { kind: "filter", filter },
      size,
      10,
      photo
    );
    expect(paintFilterWithWebGl).toHaveBeenCalledWith(
      photo,
      filter,
      size,
      4.5,
      "document"
    );
    expect(ctx.drawImage).toHaveBeenCalledWith(painted, 0, 0, 40, 30);
  });

  it("un filtro animado en movimiento, con una foto de más de Full HD, se pinta reducido solo en el lienzo; en pausa y al exportar, completo", () => {
    vi.mocked(paintFilterWithWebGl).mockReturnValue(
      document.createElement("canvas")
    );
    const paintedSize = (
      filter: PhotoFilter,
      target: "canvas" | "export",
      layer: { width: number; height: number }
    ) => {
      vi.mocked(paintFilterWithWebGl).mockClear();
      const ctx = createContext();
      paintFill(
        ctx as unknown as CanvasRenderingContext2D,
        { kind: "filter", filter },
        layer,
        1,
        photo,
        target
      );
      // Siempre ocupa todo el tamaño de la capa.
      expect(ctx.drawImage).toHaveBeenCalledWith(
        expect.anything(),
        0,
        0,
        layer.width,
        layer.height
      );
      return vi.mocked(paintFilterWithWebGl).mock.calls[0][2];
    };
    const big = { width: 2560, height: 1440 };
    const fullHd = { width: 1080, height: 1920 };
    const moving = createPhotoFilter("bubbles");
    const paused = createPhotoFilter("bubbles", 3);
    // Más grande que Full HD: al 40 % de ancho y de alto.
    const reduced = paintedSize(moving, "canvas", big);
    expect(reduced.width).toBeCloseTo(1024, 6);
    expect(reduced.height).toBeCloseTo(576, 6);
    // Full HD o menos: completa.
    expect(paintedSize(moving, "canvas", fullHd)).toEqual(fullHd);
    expect(paintedSize(moving, "canvas", size)).toEqual(size);
    expect(paintedSize(moving, "export", big)).toEqual(big);
    expect(paintedSize(paused, "canvas", big)).toEqual(big);
    // Todos los animados se reducen; los que no se animan, nunca.
    for (const id of PHOTO_FILTER_IDS) {
      const painted = paintedSize(createPhotoFilter(id), "canvas", big);
      expect(painted.width).toBeCloseTo(
        isAnimatedFilter(id) ? 1024 : big.width,
        6
      );
    }
  });

  it("sin WebGL pinta la foto tal cual", () => {
    vi.mocked(paintFilterWithWebGl).mockReturnValue(null);
    const ctx = createContext();
    paintFill(
      ctx as unknown as CanvasRenderingContext2D,
      { kind: "filter", filter: createPhotoFilter("drawing") },
      size,
      0,
      photo
    );
    expect(ctx.drawImage).toHaveBeenCalledWith(photo, 0, 0, 40, 30);
  });
});
