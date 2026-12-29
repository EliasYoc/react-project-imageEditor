import audio from "../components/ClayTile/images/insert-clay-audio.webp?no-inline";
import date from "../components/ClayTile/images/insert-clay-date.webp?no-inline";
import files from "../components/ClayTile/images/insert-clay-files.webp?no-inline";
import nameAudio from "../components/ClayTile/images/insert-clay-name-audio.webp?no-inline";
import nameDate from "../components/ClayTile/images/insert-clay-name-date.webp?no-inline";
import nameFiles from "../components/ClayTile/images/insert-clay-name-files.webp?no-inline";
import namePhotoFrame from "../components/ClayTile/images/insert-clay-name-photo-frame.webp?no-inline";
import nameNotification from "../components/ClayTile/images/insert-clay-name-notification.webp?no-inline";
import nameTime from "../components/ClayTile/images/insert-clay-name-time.webp?no-inline";
import nameWeather from "../components/ClayTile/images/insert-clay-name-weather.webp?no-inline";
import notification from "../components/ClayTile/images/insert-clay-notification.webp?no-inline";
import photoFrame from "../components/ClayTile/images/insert-clay-photo-frame.webp?no-inline";
import time from "../components/ClayTile/images/insert-clay-time.webp?no-inline";
import weather from "../components/ClayTile/images/insert-clay-weather.webp?no-inline";
import type { InsertOptionId } from "./insertOptions";
import type { NameImage, TileSticker } from "./tileSticker";

export interface ClayTileLook {
  color: string;
  sticker: TileSticker;
  name: NameImage;
}

/** Plastilina: bloques blandos de colores, con figuras modeladas. */
export const CLAY_TILES: Record<InsertOptionId, ClayTileLook> = {
  files: {
    color: "#b7a3f7",
    sticker: { src: files, width: 172, height: 172, top: 36, left: 0 },
    name: { src: nameFiles, width: 71 },
  },
  weather: {
    color: "#8ccfff",
    sticker: { src: weather, width: 116, height: 105, top: 0, right: -2 },
    name: { src: nameWeather, width: 45 },
  },
  audio: {
    color: "#ffd9a0",
    sticker: { src: audio, width: 126, height: 96, top: 14, right: -6 },
    name: { src: nameAudio, width: 47 },
  },
  photoFrame: {
    color: "#ff9d8a",
    sticker: { src: photoFrame, width: 256, height: 108, top: 0, right: 4 },
    name: { src: namePhotoFrame, width: 50 },
  },
  notification: {
    color: "#9fe5bd",
    sticker: { src: notification, width: 112, height: 109, top: -4, right: 34 },
    name: { src: nameNotification, width: 97 },
  },
  time: {
    color: "#ffd76e",
    sticker: { src: time, width: 104, height: 104, top: 2, right: 4 },
    name: { src: nameTime, width: 39 },
  },
  date: {
    color: "#ffb0c6",
    sticker: { src: date, width: 96, height: 103, top: 0, right: 8, tilt: 5 },
    name: { src: nameDate, width: 49 },
  },
};
