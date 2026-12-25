import { Music } from "lucide-react";
import type { ReactElement } from "react";
import type { MenuItem } from "../../../components/ui/Menu";
import { useFilePicker } from "../../../hooks/useFilePicker";
import { AUDIO_FILE_TYPES } from "../constants/audioFiles";
import { addAudioFile } from "../utils/addAudioFile";
import { unlockPreview } from "../utils/audioPreview";

interface AddAudio {
  /** «Añadir audio», para el menú Insertar. */
  menuItem: MenuItem;
  /** Abre el selector de archivos (desde un toque: «Cambiar audio»). */
  pickAudio: () => void;
  /** El `<input type="file">` oculto: hay que dibujarlo siempre, fuera de menús. */
  fileInput: ReactElement;
}

/**
 * Elegir el audio del documento. El toque que abre el selector deja lista la
 * escucha (`unlockPreview`): en iOS, al elegir el archivo ya no hay gesto y
 * el audio no sonaría.
 */
export const useAddAudio = (): AddAudio => {
  const { openPicker, fileInput } = useFilePicker({
    accept: AUDIO_FILE_TYPES,
    onFile: addAudioFile,
  });
  const pickAudio = () => {
    unlockPreview();
    openPicker();
  };
  return {
    menuItem: { label: "Añadir audio", icon: Music, onSelect: pickAudio },
    pickAudio,
    fileInput,
  };
};
