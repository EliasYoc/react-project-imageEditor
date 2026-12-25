import type { ReactElement } from "react";
import { useFilePicker } from "../../../hooks/useFilePicker";
import { INSERTABLE_FILE_TYPES } from "../constants/insertableFiles";
import { insertFiles } from "../utils/insertFiles";

interface InsertImage {
  /** Abre el selector de archivos (llamar desde un clic o una opción de menú). */
  pickFiles: () => void;
  /** El `<input type="file">` oculto: hay que dibujarlo siempre, fuera de menús. */
  fileInput: ReactElement;
}

/**
 * Inserta imágenes, GIFs y stickers Lottie como elementos (encima del
 * dibujo): uno o varios a la vez, en cascada desde el centro de la vista, en
 * un solo paso del historial y en modo Texto, con el último seleccionado.
 *
 * Devuelve la función que abre el selector y el input oculto, para que el botón
 * o la opción de menú que la use la ponga donde quiera. El input va aparte
 * porque un menú desmonta sus opciones al cerrarse y el selector necesita que
 * el input siga montado cuando el usuario elige los archivos.
 */
export const useInsertImage = (): InsertImage => {
  const { openPicker, fileInput } = useFilePicker({
    accept: INSERTABLE_FILE_TYPES,
    multiple: true,
    onFiles: (files) => insertFiles(files),
  });
  return { pickFiles: openPicker, fileInput };
};
