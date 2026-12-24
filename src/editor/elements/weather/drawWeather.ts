import type { WeatherDesign, WeatherElement } from "../../model/types";
import { getFont } from "../fonts";
import { WEATHER_SIZE } from "./weatherDefaults";
import { WEATHER_LOOKS } from "./weatherDesigns";
import {
  WEATHER_FONT_ID,
  WEATHER_NUMBER_WEIGHT,
  WEATHER_UNIT_WEIGHT,
} from "./weatherFonts";
import { formatTemperature, stickerTemperature } from "./weatherTemperature";
import { paintWeatherScene } from "./weatherWebGl";

/*
 * Las medidas, en unidades del sticker (de 0 a WEATHER_SIZE), las del boceto
 * aprobado: esquinas al 18 %, la temperatura abajo a la izquierda con un
 * margen del 9 % y la unidad más pequeña, arriba.
 */
const CORNER_RADIUS = WEATHER_SIZE * 0.18;
const MARGIN = WEATHER_SIZE * 0.09;
const NUMBER_SIZE = WEATHER_SIZE * 0.3;
const UNIT_SIZE = NUMBER_SIZE * 0.4;
const NUMBER_BASELINE = WEATHER_SIZE * 0.88;
/** La parte de arriba de la unidad, a la altura de la de los números (sus mayúsculas miden un 70 %). */
const UNIT_RAISE = (NUMBER_SIZE - UNIT_SIZE) * 0.7;
const UNIT_GAP = NUMBER_SIZE * 0.04;
const ICON_SIZE = WEATHER_SIZE * 0.3;
/** El grosor de los trazos del icono, en su caja de 24 (el de lucide es 2). */
const ICON_STROKE = 1.8;

/**
 * Los lados a los que se pinta la escena: el escalón que llega al tamaño con
 * que se ve, para no cambiar el canvas de WebGL en cada paso del zoom.
 */
const SCENE_SIDES = [64, 96, 128, 192, 256, 384, 512, 768, 1024, 1536, 2048];

/** El lado de la escena para `pixelsPerUnit` píxeles por unidad, sin pasar de `maxSide`. */
export const sceneSide = (pixelsPerUnit: number, maxSide: number) => {
  const wanted = WEATHER_SIZE * pixelsPerUnit;
  const side = SCENE_SIDES.find((candidate) => candidate >= wanted) ?? maxSide;
  return Math.min(side, maxSide);
};

/**
 * Cuánto se encoge la temperatura para caber entre los márgenes: una larga
 * («−130 °F») no cabe con el tamaño de siempre.
 */
export const temperatureFit = (textWidth: number) =>
  Math.min(1, (WEATHER_SIZE - 2 * MARGIN) / textWidth);

/** Los trazos de cada icono, creados una vez. */
const iconPaths = new Map<string, Path2D>();

const iconPath = (path: string) => {
  let cached = iconPaths.get(path);
  if (!cached) {
    cached = new Path2D(path);
    iconPaths.set(path, cached);
  }
  return cached;
};

/** El diseño sencillo, sin WebGL: el color del diseño y su icono. */
const drawSimpleDesign = (
  ctx: CanvasRenderingContext2D,
  design: WeatherDesign
) => {
  const look = WEATHER_LOOKS[design];
  ctx.fillStyle = look.flat;
  ctx.fillRect(0, 0, WEATHER_SIZE, WEATHER_SIZE);
  ctx.save();
  ctx.translate(MARGIN, MARGIN);
  ctx.scale(ICON_SIZE / 24, ICON_SIZE / 24);
  ctx.strokeStyle = look.ink;
  ctx.lineWidth = ICON_STROKE;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const path of look.icon) ctx.stroke(iconPath(path));
  ctx.restore();
};

const drawTemperature = (
  ctx: CanvasRenderingContext2D,
  weather: WeatherElement,
  temperature: number,
  pixelsPerUnit: number
) => {
  const look = WEATHER_LOOKS[weather.design];
  const family = getFont(WEATHER_FONT_ID).family;
  const numberFont = `${WEATHER_NUMBER_WEIGHT} ${NUMBER_SIZE}px ${family}`;
  const unitFont = `${WEATHER_UNIT_WEIGHT} ${UNIT_SIZE}px ${family}`;
  const number = formatTemperature(temperature);
  const unit = `°${weather.unit}`;
  ctx.font = numberFont;
  const numberWidth = ctx.measureText(number).width;
  ctx.font = unitFont;
  const fit = temperatureFit(
    numberWidth + UNIT_GAP + ctx.measureText(unit).width
  );

  ctx.save();
  // Se encoge desde abajo a la izquierda: no se mueve de su sitio.
  ctx.translate(MARGIN, NUMBER_BASELINE);
  ctx.scale(fit, fit);
  ctx.fillStyle = look.ink;
  ctx.textBaseline = "alphabetic";
  if (look.hasInkShadow) {
    // La sombra no sigue la transformación: va en píxeles del canvas.
    ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
    ctx.shadowBlur = 2.4 * pixelsPerUnit * fit;
    ctx.shadowOffsetY = pixelsPerUnit * fit;
  }
  ctx.font = numberFont;
  ctx.fillText(number, 0, 0);
  ctx.font = unitFont;
  ctx.fillText(unit, numberWidth + UNIT_GAP, -UNIT_RAISE);
  ctx.restore();
};

/** Píxeles del canvas por unidad del sticker, con la transformación de `ctx`. */
const pixelsPerUnitOf = (ctx: CanvasRenderingContext2D) => {
  const { a, b } = ctx.getTransform();
  return Math.hypot(a, b);
};

/** El segundo de la escena que se ve: con «Quieto», su momento fijo. */
export const weatherSceneSeconds = (
  weather: WeatherElement,
  seconds: number
) =>
  weather.isAnimated ? seconds : WEATHER_LOOKS[weather.design].stillSeconds;

/**
 * Pinta la escena de `design` en el segundo `seconds`, sin la temperatura,
 * de (0, 0) a (WEATHER_SIZE, WEATHER_SIZE) en las coordenadas que tenga
 * `ctx` y con las esquinas redondeadas. Se pinta con WebGL al tamaño con que
 * se ve, como mucho `maxSceneSide` píxeles de lado; sin WebGL, sale el
 * diseño sencillo.
 */
export const drawWeatherScene = (
  ctx: CanvasRenderingContext2D,
  design: WeatherDesign,
  seconds: number,
  maxSceneSide: number
) => {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, WEATHER_SIZE, WEATHER_SIZE, CORNER_RADIUS);
  ctx.clip();
  const scene = paintWeatherScene(
    design,
    seconds,
    sceneSide(pixelsPerUnitOf(ctx), maxSceneSide)
  );
  if (scene) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(scene, 0, 0, WEATHER_SIZE, WEATHER_SIZE);
  } else {
    drawSimpleDesign(ctx, design);
  }
  ctx.restore();
};

/**
 * Escribe la temperatura del sticker abajo a la izquierda, en 2D: nítida a
 * cualquier tamaño. Sin temperatura (el campo vacío) o si no tiene sentido
 * con el diseño (`DESIGN_TEMPERATURES`), no escribe nada, ni la unidad.
 */
export const drawWeatherTemperature = (
  ctx: CanvasRenderingContext2D,
  weather: WeatherElement
) => {
  const temperature = stickerTemperature(weather);
  if (temperature === null) return;
  drawTemperature(ctx, weather, temperature, pixelsPerUnitOf(ctx));
};

/**
 * Pinta el sticker entero en `ctx`: la escena de su diseño en `seconds` (o
 * en su momento de «Quieto») y la temperatura. Lo usan el lienzo, la vista
 * previa del panel y la exportación.
 */
export const drawWeather = (
  ctx: CanvasRenderingContext2D,
  weather: WeatherElement,
  seconds: number,
  maxSceneSide: number
) => {
  drawWeatherScene(
    ctx,
    weather.design,
    weatherSceneSeconds(weather, seconds),
    maxSceneSide
  );
  drawWeatherTemperature(ctx, weather);
};
