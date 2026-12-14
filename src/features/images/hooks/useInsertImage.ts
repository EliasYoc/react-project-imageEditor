import type { ReactElement } from "react";
import { toast } from "../../../components/ui/Toast";
import { IMAGE_OPEN_ERROR_MESSAGE } from "../../../lib/messages";
import { useFilePicker } from "../../../hooks/useFilePicker";
import { isAnimatedImage } from "../../../editor/elements/animatedImage";
import { loadImage } from "../../../editor/elements/imageCache";
import type { ImageAnimation, Point, Size } from "../../../editor/model/types";
import {
  cascadeOffset,
  documentPointAtViewCenter,
  documentSizeInView,
} from "../../../editor/stage/viewStore";
import { editorStore } from "../../../editor/store/editorStore";
import { INSERTABLE_FILE_TYPES } from "../constants/insertableFiles";
import { isStickerFile } from "../utils/isStickerFile";
import { objectUrlFor, type ObjectUrl } from "../utils/objectUrlFor";

/**
 * Como mucho la mitad de lo que se ve del documento, para que la imagen entre
 * entera y, con zoom, no salga enorme.
 */
const MAX_DOCUMENT_FRACTION = 0.5;

/** Lo que se sabe de un archivo al leerlo, o por qué no se puede insertar. */
type ReadFile =
  | { isValid: true; size: Size; animation: ImageAnimation }
  /** `message` es el aviso para el usuario. */
  | { isValid: false; message: string };

/** Un archivo abierto que se puede insertar: su URL y lo que se sabe de él. */
type ReadyFile = {
  isValid: true;
  url: ObjectUrl;
  size: Size;
  animation: ImageAnimation;
};

/** Un archivo abierto: listo para insertarlo, o por qué no se puede. */
type OpenedFile = ReadyFile | { isValid: false; message: string };

/**
 * Una imagen: su tamaño sale de abrirla. Si es un GIF (o WebP/PNG animado)
 * que el navegador abre pero no sabe animar, se inserta quieta: es mejor que
 * no insertarla.
 */
const readImage = async (file: File, src: string): Promise<ReadFile> => {
  const image = await loadImage(src);
  const isAnimated = await isAnimatedImage(file).catch((error: unknown) => {
    console.error(error);
    return false;
  });
  return {
    isValid: true,
    size: { width: image.naturalWidth, height: image.naturalHeight },
    animation: isAnimated ? "frames" : "none",
  };
};

/** Un sticker Lottie: se comprueba que lo sea y que no pida nada de fuera. */
const readSticker = async (file: File): Promise<ReadFile> => {
  // Se descarga con el primer sticker, como lottie-web.
  const { readLottieFile } =
    await import("../../../editor/elements/lottieFile");
  const result = await readLottieFile(file);
  if (!result.isValid) return result;
  return {
    isValid: true,
    size: { width: result.data.w, height: result.data.h },
    animation: "lottie",
  };
};

/** Abre un archivo con su URL. Si no se puede insertar, suelta la URL. */
const openFile = async (file: File): Promise<OpenedFile> => {
  let url: ObjectUrl | null = null;
  try {
    url = await objectUrlFor(file);
    const read = isStickerFile(file)
      ? await readSticker(file)
      : await readImage(file, url.src);
    if (!read.isValid) {
      url.release();
      return read;
    }
    return { ...read, url };
  } catch (error) {
    url?.release();
    console.error(error);
    return { isValid: false, message: IMAGE_OPEN_ERROR_MESSAGE };
  }
};

/**
 * Su tamaño inicial en el documento: el natural, si cabe en lo que se ve del
 * documento (`visibleDocumentSize`).
 */
const fitInVisibleDocument = (
  { width, height }: Size,
  visibleDocument: Size
): Size => {
  const fit = Math.min(
    1,
    (visibleDocument.width * MAX_DOCUMENT_FRACTION) / width,
    (visibleDocument.height * MAX_DOCUMENT_FRACTION) / height
  );
  return { width: width * fit, height: height * fit };
};

/**
 * El centro del archivo número `index` (desde 0) de los insertados a la vez:
 * el primero en `start` y cada siguiente, un poco más abajo y a la derecha.
 */
const cascadeCenter = (start: Point, offset: Point, index: number): Point => ({
  x: start.x + offset.x * index,
  y: start.y + offset.y * index,
});

/**
 * Inserta los archivos elegidos, en su orden, en cascada desde el centro de
 * la vista. Los que no se pueden insertar se avisan y los demás se insertan
 * igual.
 */
const insertFiles = async (files: File[]) => {
  // Se abren todos a la vez: con varios, se espera solo al más lento.
  const opened = await Promise.all(files.map(openFile));
  const ready: ReadyFile[] = [];
  // Cada aviso, una sola vez: diez archivos que no se abren por lo mismo no
  // son diez avisos iguales.
  const messages = new Set<string>();
  for (const file of opened) {
    if (file.isValid) ready.push(file);
    else messages.add(file.message);
  }
  for (const message of messages) toast.error(message);
  if (ready.length === 0) return;

  const { addImages, setMode } = editorStore.getState();
  const start = documentPointAtViewCenter();
  const visibleDocument = documentSizeInView();
  const offset = cascadeOffset();
  addImages(
    ready.map((file, index) => ({
      src: file.url.src,
      ...fitInVisibleDocument(file.size, visibleDocument),
      center: cascadeCenter(start, offset, index),
      animation: file.animation,
    }))
  );
  // Los elementos solo se mueven en modo Texto: si se insertó desde
  // Dibujar, se pasa a él para poder colocarlos.
  setMode("text");
  for (const { url } of ready) url.keep();
};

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
    onFiles: insertFiles,
  });
  return { pickFiles: openPicker, fileInput };
};
