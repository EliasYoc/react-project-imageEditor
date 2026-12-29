import audio from "../components/ScrapbookTile/images/insert-scrapbook-audio.webp?no-inline";
import date from "../components/ScrapbookTile/images/insert-scrapbook-date.webp?no-inline";
import nameAudio from "../components/ScrapbookTile/images/insert-scrapbook-name-audio.webp?no-inline";
import nameDate from "../components/ScrapbookTile/images/insert-scrapbook-name-date.webp?no-inline";
import nameFiles from "../components/ScrapbookTile/images/insert-scrapbook-name-files.webp?no-inline";
import namePhotoFrame from "../components/ScrapbookTile/images/insert-scrapbook-name-photo-frame.webp?no-inline";
import nameNotification from "../components/ScrapbookTile/images/insert-scrapbook-name-notification.webp?no-inline";
import nameTime from "../components/ScrapbookTile/images/insert-scrapbook-name-time.webp?no-inline";
import nameWeather from "../components/ScrapbookTile/images/insert-scrapbook-name-weather.webp?no-inline";
import notification from "../components/ScrapbookTile/images/insert-scrapbook-notification.webp?no-inline";
import photoFrame from "../components/ScrapbookTile/images/insert-scrapbook-photo-frame.webp?no-inline";
import photoBack from "../components/ScrapbookTile/images/insert-scrapbook-photo-back.webp?no-inline";
import photoFront from "../components/ScrapbookTile/images/insert-scrapbook-photo-front.webp?no-inline";
import time from "../components/ScrapbookTile/images/insert-scrapbook-time.webp?no-inline";
import weather from "../components/ScrapbookTile/images/insert-scrapbook-weather.webp?no-inline";
import { tornEdge } from "../utils/tornEdge";
import type { InsertOptionId } from "./insertOptions";
import type { NameImage, TileSticker } from "./tileSticker";

export interface ScrapbookTileLook {
  /** El papel: su color o sus rayas, en CSS. */
  paper: string;
  /** Su borde rasgado (`clip-path`). */
  edge: string;
  /** Cuánto está girado el papel, en grados. */
  tilt: number;
  stickers: readonly TileSticker[];
  /** La cinta que lo pega: no todos la llevan. */
  tape?: { color: string; left: number; tilt: number };
  name: NameImage;
}

/** Papel de cuaderno: una raya `line` cada 14 px sobre `base`. */
const lined = (base: string, line: string) =>
  `repeating-linear-gradient(180deg, ${base} 0 13px, ${line} 13px 14px)`;

/** Papel cuadriculado: una línea `line` cada 12 px sobre `base`, en los dos sentidos. */
const squared = (base: string, line: string) =>
  `linear-gradient(${line} 1px, transparent 1px) 0 0 / 12px 12px, linear-gradient(90deg, ${line} 1px, transparent 1px) 0 0 / 12px 12px, ${base}`;

/** Recortes: papeles rasgados y pegados con cinta. */
export const SCRAPBOOK_TILES: Record<InsertOptionId, ScrapbookTileLook> = {
  files: {
    paper: "#cda171",
    edge: tornEdge(7, ["bottom"]),
    tilt: -1.2,
    stickers: [
      { src: photoBack, width: 98, height: 113, top: 46, left: 2, tilt: -8 },
      { src: photoFront, width: 108, height: 125, top: 78, left: 58, tilt: 7 },
    ],
    tape: { color: "#ff8fa8", left: 52, tilt: -4 },
    name: { src: nameFiles, width: 83 },
  },
  weather: {
    paper: "#a9d8f2",
    edge: tornEdge(11, ["bottom", "right"]),
    tilt: 1,
    stickers: [
      { src: weather, width: 92, height: 92, top: 12, right: 2, tilt: 6 },
    ],
    name: { src: nameWeather, width: 55 },
  },
  audio: {
    paper: lined("#fff2a8", "#e8cf6a"),
    edge: tornEdge(23, ["left"]),
    tilt: -0.8,
    stickers: [
      { src: audio, width: 122, height: 84, top: 20, right: -4, tilt: -7 },
    ],
    name: { src: nameAudio, width: 54 },
  },
  photoFrame: {
    paper: squared("#f8fafd", "#cfdcf0"),
    edge: tornEdge(37, ["left", "bottom"]),
    tilt: -0.6,
    stickers: [{ src: photoFrame, width: 256, height: 108, top: -4, right: 6 }],
    name: { src: namePhotoFrame, width: 65 },
  },
  notification: {
    paper: "#ffc3d2",
    edge: tornEdge(31, ["top", "right"]),
    tilt: 0.7,
    stickers: [
      {
        src: notification,
        width: 214,
        height: 109,
        top: 2,
        right: 2,
        tilt: -2,
      },
    ],
    tape: { color: "#7cc7f0", left: 30, tilt: -5 },
    name: { src: nameNotification, width: 114 },
  },
  time: {
    paper: "#bfe8c9",
    edge: tornEdge(43, ["bottom"]),
    tilt: -1,
    stickers: [
      { src: time, width: 100, height: 100, top: 6, right: 6, tilt: 6 },
    ],
    name: { src: nameTime, width: 51 },
  },
  date: {
    paper: lined("#dccff8", "#c3b1ee"),
    edge: tornEdge(59, ["bottom", "left"]),
    tilt: 1.2,
    stickers: [
      { src: date, width: 94, height: 104, top: 4, right: 4, tilt: 7 },
    ],
    tape: { color: "#ffd34d", left: 12, tilt: 5 },
    name: { src: nameDate, width: 59 },
  },
};
