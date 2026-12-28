import { toast } from "../../../components/ui/Toast";
import { photoFrameBox } from "../../../editor/elements/photoFrame/drawPhotoFrame";
import { loadFramePhoto } from "../../../editor/elements/photoFrame/framePhotos";
import { ensurePhotoFrameFonts } from "../../../editor/elements/photoFrame/photoFrameFonts";
import {
  isPhotoFrameElement,
  type CalendarDay,
  type PhotoCrop,
  type PhotoFrameDesign,
} from "../../../editor/model/types";
import { stickerCenter } from "../../../editor/stage/editTimeDate";
import {
  freeStickerSpot,
  visibleDocumentBesidePanel,
} from "../../../editor/stage/placeBesidePanel";
import { editorStore } from "../../../editor/store/editorStore";
import { selectElements } from "../../../editor/store/selectors";
import { IMAGE_OPEN_ERROR_MESSAGE } from "../../../lib/messages";
import {
  notInsertableHereMessage,
  objectUrlFor,
  type ObjectUrl,
} from "../../images";
import { frameGrid } from "./frameGrid";
import { readPhotoDate } from "./readPhotoDate";

/** Las fotos que se pueden poner a la vez: más no caben a la vista. */
const MAX_PHOTOS = 10;
const TOO_MANY_PHOTOS_MESSAGE = `Solo se pueden poner ${MAX_PHOTOS} fotos a la vez`;

/**
 * Cómo empieza una foto: el cuadrado más grande que cabe. En una vertical, un
 * poco más arriba de la mitad, para no cortar las cabezas.
 */
const START_CROP: PhotoCrop = { x: 0.5, y: 0.4, zoom: 1 };

/** El lado mayor de un marco nuevo, del lado más corto de lo que se ve. */
const NEW_FRAME_SHARE = 0.6;
/** Lo que ocupan varios marcos a la vez de lo que se ve. */
const GRID_SHARE = 0.94;

interface OpenedPhoto {
  url: ObjectUrl;
  photoDate: CalendarDay | null;
}

/** Abre una foto y deja listo su recorte. null si no se puede abrir. */
const openPhoto = async (file: File): Promise<OpenedPhoto | null> => {
  let url: ObjectUrl | null = null;
  try {
    url = await objectUrlFor(file);
    const photoDate = await readPhotoDate(file);
    await loadFramePhoto(url.src, START_CROP);
    return { url, photoDate };
  } catch (error) {
    url?.release();
    console.error(error);
    return null;
  }
};

/** De una en una: un móvil no tiene memoria para 10 fotos grandes abiertas. */
const openPhotosInTurn = async (files: readonly File[]) => {
  const opened: (OpenedPhoto | null)[] = [];
  for (const file of files) opened.push(await openPhoto(file));
  return opened;
};

/**
 * La esquina y la escala de `count` marcos nuevos: en el centro de lo que se
 * verá del documento junto al panel, repartidos sin taparse. Si ya hay otro justo ahí, se
 * mueven todos como al duplicar.
 */
const newPlacements = (count: number, design: PhotoFrameDesign) => {
  const { center, size: visible } = visibleDocumentBesidePanel();
  const box = photoFrameBox(design);
  const maxScale =
    (NEW_FRAME_SHARE * Math.min(visible.width, visible.height)) /
    Math.max(box.width, box.height);
  const area = {
    width: visible.width * GRID_SHARE,
    height: visible.height * GRID_SHARE,
  };
  const { scale, size, centers } = frameGrid(count, box, area, maxScale);
  const [first] = centers;
  const taken = selectElements(editorStore.getState())
    .filter(isPhotoFrameElement)
    .map((other) => stickerCenter(other, photoFrameBox(other.design)))
    // Donde tendría que estar el centro de todos para taparlo con el primero.
    .map(({ x, y }) => ({ x: x - first.x, y: y - first.y }));
  const spot = freeStickerSpot(center, size, taken);
  return centers.map(({ x, y }) => ({
    x: spot.x + x - (box.width * scale) / 2,
    y: spot.y + y - (box.height * scale) / 2,
    scale,
  }));
};

/**
 * Pone cada foto con su marco, en un solo paso del historial y con la última
 * seleccionada. Empiezan en Polaroid blanco, o con el marco y el color del
 * último que se puso. Las que no son fotos o no se pueden abrir se avisan, y
 * las demás se ponen igual.
 */
export const openPhotoFrames = async (files: File[]) => {
  // Cada aviso, una sola vez, como en «Archivos».
  const messages = new Set<string>();
  const photos = files.filter((file) => {
    if (file.type.startsWith("image/")) return true;
    messages.add(notInsertableHereMessage(file.name));
    return false;
  });
  if (photos.length > MAX_PHOTOS) messages.add(TOO_MANY_PHOTOS_MESSAGE);

  const previous = selectElements(editorStore.getState())
    .filter(isPhotoFrameElement)
    .at(-1);
  const design = previous?.design ?? "polaroid";
  const color = previous?.color ?? 0;
  const [opened] = await Promise.all([
    openPhotosInTurn(photos.slice(0, MAX_PHOTOS)),
    ensurePhotoFrameFonts(design),
  ]);
  const ready = opened.filter((photo) => photo !== null);
  if (ready.length < opened.length) messages.add(IMAGE_OPEN_ERROR_MESSAGE);
  for (const message of messages) toast.error(message);
  if (ready.length === 0) return;

  const placements = newPlacements(ready.length, design);
  const { addPhotoFrames, setMode } = editorStore.getState();
  addPhotoFrames(
    ready.map(({ url, photoDate }, index) => ({
      ...placements[index],
      src: url.src,
      crop: START_CROP,
      design,
      color,
      photoDate,
    }))
  );
  setMode("text");
  for (const { url } of ready) url.keep();
};
