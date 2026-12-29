import { createPhotoFrameElement } from "../../../editor/model/factories";
import type { PhotoFrameElement } from "../../../editor/model/types";
import { PHOTO_FRAME_DESIGNS } from "../../../editor/elements/photoFrame/drawPhotoFrame";
import { ensurePhotoFrameFonts } from "../../../editor/elements/photoFrame/photoFrameFonts";
import { createCanvas, get2dContext } from "../../../lib/canvas";
import { paintFrameCentered } from "./paintFrameCentered";

/** Lo que ocupa el marco de su card. */
const FRAME_SHARE = 0.9;
/** La foto de las cards, en píxeles: encogerla una vez y no doce. */
const CARD_PHOTO_SIDE = 200;

const cardPhoto = (photo: HTMLCanvasElement) => {
  const small = createCanvas({
    width: CARD_PHOTO_SIDE,
    height: CARD_PHOTO_SIDE,
  });
  const ctx = get2dContext(small);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, 0, 0, CARD_PHOTO_SIDE, CARD_PHOTO_SIDE);
  return small;
};

/** Lo que las cards copian del marco que se edita. */
type CardContent = Pick<
  PhotoFrameElement,
  "title" | "photoDate" | "customDate" | "isDateShown"
>;

/**
 * Pinta los 12 marcos en `canvases` (en su orden), en su primer color y con la
 * foto y los textos del usuario. Uno por frame de pantalla: los 12 de golpe
 * se notarían en un móvil. Devuelve cómo parar.
 */
export const paintFrameCards = (
  canvases: ArrayLike<HTMLCanvasElement>,
  photo: HTMLCanvasElement,
  content: CardContent
) => {
  let isActive = true;
  const small = cardPhoto(photo);
  // Las fuentes se piden todas a la vez; cada card espera solo a las suyas.
  const cards = PHOTO_FRAME_DESIGNS.map((design, index) => ({
    canvas: canvases[index],
    frame: {
      ...createPhotoFrameElement({
        id: design,
        zIndex: 0,
        x: 0,
        y: 0,
        scale: 1,
        src: "",
        crop: { x: 0.5, y: 0.5, zoom: 1 },
        design,
        color: 0,
        photoDate: content.photoDate,
      }),
      ...content,
    },
    fonts: ensurePhotoFrameFonts(design),
  }));
  const paintInTurn = async () => {
    for (const { canvas, frame, fonts } of cards) {
      await fonts;
      await new Promise(requestAnimationFrame);
      if (!isActive) return;
      paintFrameCentered(canvas, frame, small, FRAME_SHARE);
    }
  };
  void paintInTurn();
  return () => {
    isActive = false;
  };
};
