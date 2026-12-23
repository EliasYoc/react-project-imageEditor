import { drawWeatherScene } from "../../../editor/elements/weather/drawWeather";
import { WEATHER_SIZE } from "../../../editor/elements/weather/weatherDefaults";
import { WEATHER_LOOKS } from "../../../editor/elements/weather/weatherDesigns";
import type { WeatherDesign } from "../../../editor/model/types";

/** Las escenas de las cards, por diseño y lado en píxeles. */
const scenes = new Map<string, HTMLCanvasElement>();

/**
 * La escena de una card del panel: el diseño en su momento de «Quieto», sin
 * la temperatura. Se pinta una vez (con el mismo shader que el sticker, o el
 * diseño sencillo sin WebGL) y después es una imagen: las cards no se
 * animan.
 */
export const weatherThumbnailScene = (design: WeatherDesign, side: number) => {
  const key = `${design}:${side}`;
  const cached = scenes.get(key);
  if (cached) return cached;
  const scene = document.createElement("canvas");
  scene.width = side;
  scene.height = side;
  const ctx = scene.getContext("2d");
  if (ctx) {
    ctx.scale(side / WEATHER_SIZE, side / WEATHER_SIZE);
    drawWeatherScene(ctx, design, WEATHER_LOOKS[design].stillSeconds, side);
  }
  scenes.set(key, scene);
  return scene;
};
