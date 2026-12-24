import { useEffect, useRef } from "react";
import { drawWeather } from "../../../../editor/elements/weather/drawWeather";
import { WEATHER_SIZE } from "../../../../editor/elements/weather/weatherDefaults";
import type { WeatherElement } from "../../../../editor/model/types";
import { useWeatherFonts } from "../../../../editor/stage/elementHooks";
import styles from "./WeatherPreview.module.css";

/** El lado máximo de la escena de la vista previa, en píxeles. */
const PREVIEW_SCENE_SIDE = 512;

/**
 * La vista previa del panel: el sticker como queda, moviéndose si es
 * «Animado». Lleva su propio reloj: con el panel abierto, el sticker del
 * lienzo se queda quieto. Con la pestaña oculta, el navegador la para.
 */
const WeatherPreview = ({ weather }: { weather: WeatherElement }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const areFontsSettled = useWeatherFonts();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !areFontsSettled) return;
    const side = Math.round(canvas.clientWidth * devicePixelRatio);
    canvas.width = side;
    canvas.height = side;
    const paint = (seconds: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, side, side);
      ctx.setTransform(side / WEATHER_SIZE, 0, 0, side / WEATHER_SIZE, 0, 0);
      drawWeather(ctx, weather, seconds, PREVIEW_SCENE_SIDE);
    };
    if (!weather.isAnimated) {
      paint(0);
      return;
    }
    let frame = requestAnimationFrame(function loop(now) {
      paint(now / 1000);
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [weather, areFontsSettled]);

  // Lo que muestra ya lo dicen los controles de al lado.
  return <canvas ref={canvasRef} className={styles.preview} aria-hidden />;
};

export default WeatherPreview;
