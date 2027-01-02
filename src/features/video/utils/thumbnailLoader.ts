import type { Size } from "../../../editor/model/types";
import type {
  ThumbnailImage,
  ThumbnailReader,
  ThumbnailSlot,
} from "./readThumbnails";

/**
 * Cuántas miniaturas se guardan de cada video: tres pantallas de un escritorio
 * ancho. Cada una ocupa unos 90 kB.
 */
export const MAX_THUMBNAILS = 160;

/**
 * Las miniaturas ya leídas de cada video, de la que hace más que no se ve a la
 * última. Duran lo que el archivo esté abierto: al volver a la sección
 * Reproductor no se leen otra vez.
 */
const loadedThumbnails = new WeakMap<File, Map<string, ThumbnailImage>>();

const thumbnailsOf = (file: File) => {
  const loaded =
    loadedThumbnails.get(file) ?? new Map<string, ThumbnailImage>();
  loadedThumbnails.set(file, loaded);
  return loaded;
};

const keyOf = ({ start, end }: ThumbnailSlot) => `${start}-${end}`;

export interface ThumbnailLoader {
  /** La miniatura de un tramo, si ya está leída. */
  get: (slot: ThumbnailSlot) => ThumbnailImage | undefined;
  /**
   * Los tramos que se ven ahora, en orden: lee los que falten. Si al llamar
   * otra vez ya se mira otra parte, deja los de antes.
   */
  show: (slots: readonly ThumbnailSlot[]) => void;
  stop: () => void;
}

/**
 * Lee las miniaturas de las partes del video que se ven. Avisa con `onLoad` de
 * cada una. Si no se pueden leer, no avisa, y la tira funciona igual sin ellas.
 */
export const createThumbnailLoader = (
  file: File,
  /** Lo que tienen que llenar, en píxeles. */
  box: Size,
  onLoad: () => void
): ThumbnailLoader => {
  const loaded = thumbnailsOf(file);
  /** Los tramos sin fotogramas: no se vuelven a pedir. */
  const empty = new Set<string>();
  let wanted: readonly ThumbnailSlot[] = [];
  let wantedKeys = new Set<string>();
  let isReading = false;
  /** Falso si el navegador no puede: no se intenta otra vez. */
  let canRead = true;
  let isStopped = false;

  const save = (slot: ThumbnailSlot, image: ThumbnailImage) => {
    loaded.set(keyOf(slot), image);
    for (const key of loaded.keys()) {
      if (loaded.size <= MAX_THUMBNAILS) return;
      if (!wantedKeys.has(key)) loaded.delete(key);
    }
  };

  const missingSlots = () =>
    wanted.filter((slot) => {
      const key = keyOf(slot);
      return !loaded.has(key) && !empty.has(key);
    });

  /** Lee esos tramos en orden, hasta llegar a uno que ya no se ve. */
  const readSlots = async (
    reader: ThumbnailReader,
    slots: readonly ThumbnailSlot[]
  ) => {
    for await (const { slot, image } of reader.read(slots)) {
      if (isStopped) return;
      save(slot, image);
      onLoad();
      const next = slots.at(slots.indexOf(slot) + 1);
      if (next && !wantedKeys.has(keyOf(next))) return;
    }
    for (const slot of slots) {
      if (!loaded.has(keyOf(slot))) empty.add(keyOf(slot));
    }
  };

  let reader: ThumbnailReader | null = null;
  const readMissing = async () => {
    isReading = true;
    try {
      const { openThumbnails } = await import("./readThumbnails");
      reader ??= await openThumbnails(file, box);
      canRead = reader !== null;
      while (reader && !isStopped) {
        const slots = missingSlots();
        if (slots.length === 0) break;
        await readSlots(reader, slots);
      }
    } catch (error) {
      canRead = false;
      console.error("No se pudieron leer las miniaturas del video", error);
    } finally {
      isReading = false;
      if (isStopped || !canRead) reader?.close();
    }
  };

  return {
    get: (slot) => loaded.get(keyOf(slot)),
    show: (slots) => {
      wanted = slots;
      wantedKeys = new Set(slots.map(keyOf));
      // Las que se ven pasan al final: son las últimas que se sueltan.
      for (const key of wantedKeys) {
        const image = loaded.get(key);
        if (!image) continue;
        loaded.delete(key);
        loaded.set(key, image);
      }
      if (canRead && !isReading && missingSlots().length > 0) {
        void readMissing();
      }
    },
    stop: () => {
      isStopped = true;
      if (!isReading) reader?.close();
    },
  };
};
