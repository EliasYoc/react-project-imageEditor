import {
  drawPhotoFrame,
  photoFrameBox,
} from "../../../editor/elements/photoFrame/drawPhotoFrame";
import type {
  PhotoFrameDesign,
  PhotoFrameElement,
} from "../../../editor/model/types";

/**
 * La escala con la que un marco ocupa `share` de un cuadrado de lado `side`:
 * lo que sobra es para su sombra.
 */
export const centeredFrameScale = (
  design: PhotoFrameDesign,
  side: number,
  share: number
) => {
  const { width, height } = photoFrameBox(design);
  return (side * share) / Math.max(width, height);
};

/** Pinta el marco en el centro de `canvas`, que es cuadrado. */
export const paintFrameCentered = (
  canvas: HTMLCanvasElement,
  frame: PhotoFrameElement,
  photo: HTMLCanvasElement,
  share: number
) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const side = Math.round(canvas.clientWidth * devicePixelRatio);
  if (canvas.width !== side) {
    canvas.width = side;
    canvas.height = side;
  }
  const box = photoFrameBox(frame.design);
  const scale = centeredFrameScale(frame.design, side, share);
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
  drawPhotoFrame(ctx, frame, photo);
};
