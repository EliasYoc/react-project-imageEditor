import type { DateElement, TimeElement } from "../../model/types";
import { ensureFont, isFontReady } from "../fontLoader";
import type { FontId } from "../fonts";

type FontWeight = readonly [FontId, number];

/*
 * Las fuentes de cada tipo de sticker, todas ya en la app. Se cargan todas
 * las de su tipo: el panel enseña los 8 diseños a la vez. «Grande» y los
 * números de «Agujas» van con Rubik y no con Raleway (la del boceto): los
 * números de Raleway suben y bajan, y el canvas no puede ponerlos rectos.
 */
const TIME_FONTS: readonly FontWeight[] = [
  ["rubik", 300],
  ["rubik", 500],
  ["rubik", 600],
  ["rubik", 700],
  ["comfortaa", 700],
  ["pressStart2p", 400],
];

const DATE_FONTS: readonly FontWeight[] = [
  ["rubik", 500],
  ["rubik", 600],
  ["rubik", 700],
  ["dancingScript", 700],
  ["cinzel", 600],
  ["sourceCodePro", 700],
];

type TimeDateTask = (TimeElement | DateElement)["whatTask"];

const fontsOf = (task: TimeDateTask) =>
  task === "time" ? TIME_FONTS : DATE_FONTS;

/** Las fuentes de los stickers de `task` ya se pueden usar para pintar. */
export const areTimeDateFontsReady = (task: TimeDateTask) =>
  fontsOf(task).every(([id, weight]) => isFontReady(id, weight));

/**
 * Descarga las fuentes de los stickers de `task`. Hay que esperarlas antes
 * de pintar o de medir: si no, el texto sale con la de reserva y el sticker
 * cambia de tamaño al llegar.
 */
export const ensureTimeDateFonts = (task: TimeDateTask) =>
  Promise.all(fontsOf(task).map(([id, weight]) => ensureFont(id, weight)));
