import type { PhotoFrameDesign } from "../../model/types";
import { ensureFont, isFontReady } from "../fontLoader";
import type { FontId } from "../fonts";

/**
 * Las fuentes de cada marco, todas ya en la app. Cada uno espera solo a las
 * suyas.
 */
const FRAME_FONTS: Record<
  PhotoFrameDesign,
  readonly (readonly [FontId, number])[]
> = {
  polaroid: [
    ["caveat", 700],
    ["caveat", 500],
  ],
  explorer: [["pressStart2p", 400]],
  classic: [
    ["cinzel", 800],
    ["cinzel", 600],
  ],
  clothesline: [["indieFlower", 400]],
  film: [
    ["sourceCodePro", 700],
    ["sourceCodePro", 600],
  ],
  stamp: [
    ["cinzel", 700],
    ["cinzel", 800],
    ["rubik", 700],
    ["rubik", 800],
  ],
  wanted: [
    ["specialElite", 400],
    ["cinzel", 900],
  ],
  newspaper: [
    ["cinzel", 700],
    ["cinzel", 900],
  ],
  window: [
    ["rubik", 400],
    ["rubik", 600],
  ],
  post: [
    ["rubik", 400],
    ["rubik", 600],
  ],
  papelPicado: [["lobsterTwo", 700]],
  album: [
    ["permanentMarker", 400],
    ["specialElite", 400],
  ],
};

/** Las fuentes del marco ya se pueden usar para pintar. */
export const arePhotoFrameFontsReady = (design: PhotoFrameDesign) =>
  FRAME_FONTS[design].every(([id, weight]) => isFontReady(id, weight));

/** Descarga las fuentes del marco. Hay que esperarlas antes de pintarlo. */
export const ensurePhotoFrameFonts = (design: PhotoFrameDesign) =>
  Promise.all(
    FRAME_FONTS[design].map(([id, weight]) => ensureFont(id, weight))
  );
