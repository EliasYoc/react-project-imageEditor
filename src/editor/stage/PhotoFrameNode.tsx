import { memo, useEffect, useMemo } from "react";
import { Shape } from "react-konva/lib/ReactKonvaCore";
import { nextInList } from "../../lib/nextInList";
import { photoFrameNodeConfig } from "../elements/nodeConfig";
import { PHOTO_FRAME_DESIGNS } from "../elements/photoFrame/drawPhotoFrame";
import { ensurePhotoFrameFonts } from "../elements/photoFrame/photoFrameFonts";
import type { PhotoFrameElement } from "../model/types";
import { useFramePhoto, usePhotoFrameFonts } from "./elementHooks";
import type { useElementHandlers } from "./useElementHandlers";

interface PhotoFrameNodeProps {
  element: PhotoFrameElement;
  isInteractive: boolean;
  handlers: ReturnType<typeof useElementHandlers>;
}

/**
 * Una foto con marco en el lienzo. No se ve hasta tener su foto recortada y
 * las fuentes de su diseño, pero el nodo está desde el principio: el marco de
 * selección se engancha a él al ponerla.
 */
export const PhotoFrameNode = memo(function PhotoFrameNode({
  element,
  isInteractive,
  handlers,
}: PhotoFrameNodeProps) {
  const { src, crop, design } = element;
  const photo = useFramePhoto(src, crop);
  const areFontsSettled = usePhotoFrameFonts(design);
  const config = useMemo(
    () => photoFrameNodeConfig(element, photo),
    [element, photo]
  );

  // Al tocarlo pasa al siguiente diseño: con sus fuentes ya listas, no
  // desaparece mientras se descargan.
  useEffect(() => {
    if (areFontsSettled) {
      void ensurePhotoFrameFonts(nextInList(PHOTO_FRAME_DESIGNS, design));
    }
  }, [areFontsSettled, design]);

  return (
    <Shape
      {...config}
      visible={photo !== null && areFontsSettled}
      draggable={isInteractive}
      {...handlers.forElement(element)}
    />
  );
});
