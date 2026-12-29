import { useEffect, useState } from "react";
import {
  closeFrameDraft,
  openFrameDraft,
} from "../../../editor/elements/photoFrame/framePhotos";
import type { Size } from "../../../editor/model/types";

/**
 * Prepara la foto para moverla en el panel, mientras está abierto. Devuelve
 * sus medidas; null hasta que está lista.
 */
export const useFrameDraft = (src: string): Size | null => {
  const [opened, setOpened] = useState<{ src: string; size: Size } | null>(
    null
  );
  useEffect(() => {
    let isActive = true;
    openFrameDraft(src)
      .then((size) => {
        if (isActive) setOpened({ src, size });
      })
      .catch((error) => console.error(error));
    return () => {
      isActive = false;
      closeFrameDraft();
    };
  }, [src]);
  return opened?.src === src ? opened.size : null;
};
