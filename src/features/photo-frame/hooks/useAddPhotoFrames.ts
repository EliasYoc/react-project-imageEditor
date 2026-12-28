import type { ReactElement } from "react";
import { useFilePicker } from "../../../hooks/useFilePicker";
import { openPhotoFrames } from "../utils/openPhotoFrames";

interface AddPhotoFrames {
  /** Abre el selector de fotos (llamar desde un toque). */
  pickPhotos: () => void;
  /** El `<input type="file">` oculto: hay que dibujarlo siempre, fuera de menús. */
  fileInput: ReactElement;
}

/** Elegir una o varias fotos para ponerlas con marco. */
export const useAddPhotoFrames = (): AddPhotoFrames => {
  const { openPicker, fileInput } = useFilePicker({
    accept: "image/*",
    multiple: true,
    onFiles: openPhotoFrames,
  });
  return { pickPhotos: openPicker, fileInput };
};
