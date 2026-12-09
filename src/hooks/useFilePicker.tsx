import { useRef, type ChangeEvent, type ReactElement } from "react";

/** Un selector de un solo archivo. */
interface SingleFileOptions {
  /** Tipos de archivo que acepta el selector (el atributo `accept`). */
  accept: string;
  multiple?: false;
  /** Recibe el archivo elegido; no se llama si se cancela el selector. */
  onFile: (file: File) => void | Promise<void>;
}

/** Un selector que deja elegir varios archivos a la vez. */
interface MultipleFilesOptions {
  /** Tipos de archivo que acepta el selector (el atributo `accept`). */
  accept: string;
  multiple: true;
  /**
   * Recibe los archivos elegidos, en el orden del selector; no se llama si
   * se cancela.
   */
  onFiles: (files: File[]) => void | Promise<void>;
}

type FilePickerOptions = SingleFileOptions | MultipleFilesOptions;

interface FilePicker {
  /** Abre el selector de archivos (llamar desde un clic o una opción de menú). */
  openPicker: () => void;
  /**
   * El `<input type="file">` oculto: hay que dibujarlo siempre, fuera de
   * menús (un menú desmonta sus opciones al cerrarse y el selector necesita que
   * el input siga montado cuando el usuario elige el archivo).
   */
  fileInput: ReactElement;
}

/**
 * Un selector de archivos: de uno solo o, con `multiple`, de varios. El input
 * va oculto y lo abre un botón: así el botón recibe foco y funciona con
 * teclado (un `<label>` no).
 */
export const useFilePicker = (options: FilePickerOptions): FilePicker => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    // Se copian antes de vaciar el input: vaciarlo vacía también su lista.
    const files = Array.from(input.files ?? []);
    // Permite volver a elegir el mismo archivo.
    input.value = "";
    if (files.length === 0) return;
    if (options.multiple) void options.onFiles(files);
    else void options.onFile(files[0]);
  };

  return {
    openPicker: () => inputRef.current?.click(),
    fileInput: (
      <input
        ref={inputRef}
        hidden
        type="file"
        accept={options.accept}
        multiple={options.multiple}
        onChange={handleChange}
      />
    ),
  };
};
