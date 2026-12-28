import type { PhotoFrameDesign, PhotoFrameElement } from "../../model/types";
import { album } from "./designs/album";
import { classic } from "./designs/classic";
import { clothesline } from "./designs/clothesline";
import { explorer } from "./designs/explorer";
import { film } from "./designs/film";
import { newspaper } from "./designs/newspaper";
import { papelPicado } from "./designs/papelPicado";
import { polaroid } from "./designs/polaroid";
import { post } from "./designs/post";
import { stamp } from "./designs/stamp";
import { wanted } from "./designs/wanted";
import { windowFrame } from "./designs/window";
import type { FramePainter } from "./frameCanvas";

/**
 * El pintor de cada marco, en el orden en que salen en el panel y en que se
 * pasa de uno a otro al tocarlo.
 */
export const PHOTO_FRAME_PAINTERS: Record<PhotoFrameDesign, FramePainter> = {
  polaroid,
  explorer,
  classic,
  clothesline,
  film,
  stamp,
  wanted,
  newspaper,
  window: windowFrame,
  post,
  papelPicado,
  album,
};

export const PHOTO_FRAME_DESIGNS = Object.keys(
  PHOTO_FRAME_PAINTERS
) as PhotoFrameDesign[];

/** Lo que mide un marco, sin su escala. Es lo mismo con texto y sin él. */
export const photoFrameBox = (design: PhotoFrameDesign) =>
  PHOTO_FRAME_PAINTERS[design].size;

/** La fecha que enseña el marco: la de la foto o la del usuario. */
export const shownFrameDate = ({
  photoDate,
  customDate,
  isDateShown,
}: Pick<PhotoFrameElement, "photoDate" | "customDate" | "isDateShown">) =>
  isDateShown ? (photoDate ?? customDate) : null;

/** Pinta el marco con su esquina en el origen y su foto ya recortada. */
export const drawPhotoFrame = (
  ctx: CanvasRenderingContext2D,
  element: PhotoFrameElement,
  photo: HTMLCanvasElement
) => {
  const { size, draw } = PHOTO_FRAME_PAINTERS[element.design];
  ctx.save();
  ctx.translate(size.width / 2, size.height / 2);
  draw(
    ctx,
    { photo, title: element.title.trim(), date: shownFrameDate(element) },
    element.color
  );
  ctx.restore();
};
