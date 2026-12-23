import { useEffect, useRef } from "react";
import { drawWeatherTemperature } from "../../../../editor/elements/weather/drawWeather";
import { WEATHER_SIZE } from "../../../../editor/elements/weather/weatherDefaults";
import type {
  WeatherDesign,
  WeatherElement,
} from "../../../../editor/model/types";
import { useWeatherFonts } from "../../../../editor/stage/elementHooks";
import { weatherThumbnailScene } from "../../utils/weatherThumbnails";
import styles from "./WeatherThumbnail.module.css";

interface WeatherThumbnailProps {
  /** El clima del documento: su temperatura sale en la card. */
  weather: WeatherElement;
  design: WeatherDesign;
}

/**
 * La card de un diseño: su escena quieta (una imagen, ver
 * `weatherThumbnailScene`) con la temperatura del clima encima. Al cambiar la
 * temperatura solo se vuelve a escribir el número.
 */
const WeatherThumbnail = ({ weather, design }: WeatherThumbnailProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const areFontsSettled = useWeatherFonts();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const side = Math.round(canvas.clientWidth * devicePixelRatio);
    if (canvas.width !== side) {
      canvas.width = side;
      canvas.height = side;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, side, side);
    ctx.drawImage(weatherThumbnailScene(design, side), 0, 0);
    if (!areFontsSettled) return;
    ctx.setTransform(side / WEATHER_SIZE, 0, 0, side / WEATHER_SIZE, 0, 0);
    drawWeatherTemperature(ctx, { ...weather, design });
  }, [weather, design, areFontsSettled]);

  return <canvas ref={canvasRef} className={styles.thumbnail} aria-hidden />;
};

export default WeatherThumbnail;
