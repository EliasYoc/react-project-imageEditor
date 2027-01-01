import type { ReactElement } from "react";
import { editorStore } from "../../../editor/store/editorStore";
import { selectHasVideo } from "../../../editor/store/selectors";
import { useFilePicker } from "../../../hooks/useFilePicker";
import { AUDIO_FILE_TYPES } from "../constants/audioFiles";
import { addAudioFile } from "../utils/addAudioFile";
import { unlockPreview } from "../utils/audioPreview";

interface AddAudio {
  /**
   * Abre el selector de archivos, desde un toque: «Audio», en el menú
   * Insertar, o «Cambiar audio».
   */
  pickAudio: () => void;
  /** El `<input type="file">` oculto: hay que dibujarlo siempre, fuera de menús. */
  fileInput: ReactElement;
}

/**
 * Elegir el audio del documento. El toque que abre el selector deja lista la
 * escucha (`unlockPreview`): en iOS, al elegir el archivo ya no hay gesto y
 * el audio no sonaría. En un video no hace falta: suena al reproducirlo.
 */
export const useAddAudio = (): AddAudio => {
  const { openPicker, fileInput } = useFilePicker({
    accept: AUDIO_FILE_TYPES,
    onFile: addAudioFile,
  });
  const pickAudio = () => {
    if (!selectHasVideo(editorStore.getState())) unlockPreview();
    openPicker();
  };
  return { pickAudio, fileInput };
};
