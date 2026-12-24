import {
  TIME_DATE_SQUARE,
  drawTimeDate,
  timeDateBox,
} from "../../../editor/elements/timeDate/drawTimeDate";
import type { DateElement, TimeElement } from "../../../editor/model/types";

/**
 * Pinta el sticker en el centro de `canvas` (cuadrado), como en las cards
 * del boceto: el cuadrado de las cards llena el canvas. Si el sticker fuera
 * más grande, se encoge para caber.
 */
export const paintStickerCentered = (
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  element: TimeElement | DateElement,
  seconds: number
) => {
  const side = Math.round(canvas.clientWidth * devicePixelRatio);
  if (canvas.width !== side) {
    canvas.width = side;
    canvas.height = side;
  }
  const box = timeDateBox(element);
  const scale = side / Math.max(TIME_DATE_SQUARE, box.width, box.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, side, side);
  ctx.setTransform(
    scale,
    0,
    0,
    scale,
    (side - box.width * scale) / 2,
    (side - box.height * scale) / 2
  );
  drawTimeDate(ctx, element, seconds);
};
