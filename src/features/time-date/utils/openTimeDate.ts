import { Calendar, Clock } from "lucide-react";
import type { MenuItem } from "../../../components/ui/Menu";
import {
  TIME_DATE_SQUARE,
  timeDateBox,
} from "../../../editor/elements/timeDate/drawTimeDate";
import { ensureTimeDateFonts } from "../../../editor/elements/timeDate/timeDateFonts";
import {
  createDateElement,
  createTimeElement,
} from "../../../editor/model/factories";
import {
  isDateElement,
  isTimeDateElement,
  isTimeElement,
  type DateElement,
  type Point,
  type Size,
  type TimeElement,
} from "../../../editor/model/types";
import {
  centerInsideDocument,
  newStickerSpot,
} from "../../../editor/stage/placeBesidePanel";
import { cascadeOffset } from "../../../editor/stage/viewStore";
import { editorStore } from "../../../editor/store/editorStore";
import { selectElements } from "../../../editor/store/selectors";
import { TIME_DATE_TEXTS } from "../constants/timeDateTexts";
import { stickerCenter } from "../../../editor/stage/editTimeDate";
import { dateToday, timeNow } from "./timeDateFields";

/** Cuántas veces se mueve, como mucho, un sticker nuevo que cae encima de otro. */
const MAX_CASCADE_STEPS = 20;

/**
 * 12 h si el idioma del navegador usa el reloj de 12 h (México, Estados
 * Unidos); 24 h si no (España). Con el idioma del navegador y no el de
 * `Intl` por defecto, que en Edge es la región del sistema.
 */
const usesTwelveHourClock = () => {
  const { hourCycle } = new Intl.DateTimeFormat(navigator.language, {
    hour: "numeric",
  }).resolvedOptions();
  return hourCycle === "h11" || hourCycle === "h12";
};

/** El último sticker de hora (o de fecha) puesto: el nuevo copia su estilo. */
const lastTime = () =>
  selectElements(editorStore.getState()).filter(isTimeElement).at(-1);
const lastDate = () =>
  selectElements(editorStore.getState()).filter(isDateElement).at(-1);

/** Hay otro sticker de hora o de fecha con el centro en `center` (o casi). */
const isSpotTaken = (center: Point, tolerance: number) =>
  selectElements(editorStore.getState())
    .filter(isTimeDateElement)
    .some((other) => {
      const otherCenter = stickerCenter(other, timeDateBox(other));
      return (
        Math.abs(otherCenter.x - center.x) < tolerance &&
        Math.abs(otherCenter.y - center.y) < tolerance
      );
    });

/**
 * Dónde va un sticker nuevo y con qué escala: en el centro de lo que se verá
 * junto al panel, con el cuadrado de las cards al 40 % del lado más corto
 * (como el clima), y dentro del documento. Si ya hay otro justo ahí, se
 * mueve como al duplicar, para que no queden uno encima de otro.
 */
const newPlacement = (sticker: TimeElement | DateElement) => {
  const { center, side } = newStickerSpot();
  const scale = side / TIME_DATE_SQUARE;
  const box = timeDateBox(sticker);
  const size: Size = { width: box.width * scale, height: box.height * scale };
  const { canvasSize } = editorStore.getState();
  const offset = cascadeOffset();
  let spot = centerInsideDocument(center, size, canvasSize);
  for (
    let step = 0;
    step < MAX_CASCADE_STEPS && isSpotTaken(spot, offset.x / 2);
    step++
  ) {
    spot = centerInsideDocument(
      { x: spot.x + offset.x, y: spot.y + offset.y },
      size,
      canvasSize
    );
  }
  return {
    x: spot.x - size.width / 2,
    y: spot.y - size.height / 2,
    scale,
  };
};

/** Lo que no cambia de un sticker nuevo hasta saber dónde va. */
const UNPLACED = { id: "", zIndex: 0, x: 0, y: 0, scale: 1 };

/** Pasa a modo Texto (el sticker queda seleccionado) y abre su panel. */
const startEditing = (id: string) => {
  const { setMode, startTimeDateEditing } = editorStore.getState();
  setMode("text");
  startTimeDateEditing(id);
};

/**
 * Pone un sticker de hora con la hora de ahora y abre su panel. Empieza en
 * Píldora y con el formato del idioma del navegador, o con el diseño, el
 * color y el formato del último que se puso. Antes carga sus fuentes: mide
 * lo que su texto, y así sale entero desde el principio.
 */
const openTime = async () => {
  await ensureTimeDateFonts("time");
  const previous = lastTime();
  const fields = {
    design: previous?.design ?? "pill",
    color: previous?.color ?? 0,
    isTwelveHour: previous?.isTwelveHour ?? usesTwelveHourClock(),
    ...timeNow(),
  };
  const placement = newPlacement(createTimeElement({ ...UNPLACED, ...fields }));
  startEditing(editorStore.getState().addTime({ ...fields, ...placement }));
};

/**
 * Pone un sticker de fecha con la de hoy y abre su panel. Empieza en
 * Calendario, o con el diseño y el color del último que se puso.
 */
const openDate = async () => {
  await ensureTimeDateFonts("date");
  const previous = lastDate();
  const fields = {
    design: previous?.design ?? "calendar",
    color: previous?.color ?? 0,
    ...dateToday(),
  };
  const placement = newPlacement(createDateElement({ ...UNPLACED, ...fields }));
  startEditing(editorStore.getState().addDate({ ...fields, ...placement }));
};

/** «Añadir hora», para el menú Insertar (también en un video). */
export const ADD_TIME_MENU_ITEM: MenuItem = {
  label: TIME_DATE_TEXTS.addTime,
  icon: Clock,
  onSelect: () => void openTime(),
};

/** «Añadir fecha», para el menú Insertar (también en un video). */
export const ADD_DATE_MENU_ITEM: MenuItem = {
  label: TIME_DATE_TEXTS.addDate,
  icon: Calendar,
  onSelect: () => void openDate(),
};
