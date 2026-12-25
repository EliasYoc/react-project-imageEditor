import {
  drawCover,
  drawTitleLines,
  instantFont,
  withShadow,
  type DrawCardStyle,
} from "./cardDrawing";
import { MUSIC_CARD_SIZES } from "./musicCardSizes";

const { width, height } = MUSIC_CARD_SIZES.polaroid;
/** El marco sin girar; `MUSIC_CARD_SIZES` mide la caja ya girada. */
const FRAME = { width: 178, height: 222 };
const PHOTO = 154;
const TILT = (-4 * Math.PI) / 180;
const CAPTION_TOP = 12 + PHOTO;

/**
 * Polaroid: la carátula como una foto instantánea, un poco torcida, con el
 * título escrito a mano debajo.
 */
export const drawPolaroid: DrawCardStyle = (context, frame) => {
  const { palette } = frame;
  context.save();
  context.translate(width / 2, height / 2);
  context.rotate(TILT);
  context.translate(-FRAME.width / 2, -FRAME.height / 2);
  withShadow(context, { offsetY: 10, blur: 24, opacity: 0.3 }, () => {
    context.fillStyle = palette.frame;
    context.fillRect(0, 0, FRAME.width, FRAME.height);
  });
  drawCover(context, frame.cover, { x: 12, y: 12, size: PHOTO, radius: 0 });
  const isSliding = drawTitleLines(
    context,
    frame,
    { x: (FRAME.width - 150) / 2, width: 150, align: "center" },
    {
      title: { font: instantFont(24), size: 24, color: palette.ink },
      artist: { font: instantFont(17), size: 17, color: palette.inkSecondary },
      titleY: CAPTION_TOP + 5.45 + 13.2,
      artistY: CAPTION_TOP + 5.45 + 26.4 + 9.35,
      titleAloneY: CAPTION_TOP + 28,
    }
  );
  context.restore();
  return isSliding;
};
