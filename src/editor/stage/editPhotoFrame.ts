import { photoFrameBox } from "../elements/photoFrame/drawPhotoFrame";
import type { PhotoFrameDesign, PhotoFrameElement } from "../model/types";
import type { PhotoFramePatch } from "../store/editorStore";
import { cornerKeepingCenter } from "./editTimeDate";

/**
 * Lo que cambia en un marco al pasar a `design`: también su esquina, porque
 * cada diseño mide distinto y su centro no se mueve.
 */
export const photoFrameDesignPatch = (
  frame: PhotoFrameElement,
  design: PhotoFrameDesign
): PhotoFramePatch => ({
  design,
  ...cornerKeepingCenter(
    frame,
    photoFrameBox(frame.design),
    photoFrameBox(design)
  ),
});
