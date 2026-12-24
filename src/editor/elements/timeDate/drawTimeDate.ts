import type { DateElement, Size, TimeElement } from "../../model/types";
import { DATE_PAINTERS } from "./drawDateSticker";
import { TIME_PAINTERS } from "./drawTimeSticker";
import { timeMotion } from "./timeDateMotion";

/**
 * El lado del cuadrado de las cards del panel, en unidades del sticker (sin
 * `scale`). Los diseños miden en centésimas de él, como el boceto (`cqw`).
 */
export const TIME_DATE_SQUARE = 200;
const UNITS_PER_HUNDREDTH = TIME_DATE_SQUARE / 100;

type TimeDateElement = TimeElement | DateElement;

/** Lo que mide el diseño, en centésimas del cuadrado. */
const designSize = (ctx: CanvasRenderingContext2D, element: TimeDateElement) =>
  element.whatTask === "time"
    ? TIME_PAINTERS[element.design].size(ctx, element)
    : DATE_PAINTERS[element.design].size(ctx, element);

let measuringContext: CanvasRenderingContext2D | null | undefined;

/** Un canvas solo para medir los textos, creado una vez. */
const getMeasuringContext = () =>
  measuringContext === undefined
    ? (measuringContext = document.createElement("canvas").getContext("2d"))
    : measuringContext;

/**
 * Lo que mide el sticker en unidades, sin `scale`: lo de su diseño, con su
 * hora o su fecha (una píldora con «12:59» es más ancha que con «1:05»). Sus
 * fuentes tienen que estar cargadas (`ensureTimeDateFonts`). Sin canvas (los
 * tests), el cuadrado entero.
 */
export const timeDateBox = (element: TimeDateElement): Size => {
  const ctx = getMeasuringContext();
  if (!ctx) return { width: TIME_DATE_SQUARE, height: TIME_DATE_SQUARE };
  const size = designSize(ctx, element);
  return {
    width: size.width * UNITS_PER_HUNDREDTH,
    height: size.height * UNITS_PER_HUNDREDTH,
  };
};

/**
 * Pinta el sticker en `ctx`, de (0, 0) a lo que mide (`timeDateBox`), en el
 * segundo `seconds` de las animaciones (una hora «Quieto» o una fecha no
 * cambian). Lo usan el lienzo, la vista previa, las cards del panel y la
 * exportación.
 */
export const drawTimeDate = (
  ctx: CanvasRenderingContext2D,
  element: TimeDateElement,
  seconds: number
) => {
  ctx.save();
  ctx.scale(UNITS_PER_HUNDREDTH, UNITS_PER_HUNDREDTH);
  const size = designSize(ctx, element);
  ctx.translate(size.width / 2, size.height / 2);
  if (element.whatTask === "time") {
    TIME_PAINTERS[element.design].draw(
      ctx,
      element,
      size,
      timeMotion(element, seconds)
    );
  } else {
    DATE_PAINTERS[element.design].draw(ctx, element, size);
  }
  ctx.restore();
};
