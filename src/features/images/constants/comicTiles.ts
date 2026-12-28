import audio from "../components/ComicTile/images/insert-comic-audio.webp?no-inline";
import date from "../components/ComicTile/images/insert-comic-date.webp?no-inline";
import files from "../components/ComicTile/images/insert-comic-files.webp?no-inline";
import nameAudio from "../components/ComicTile/images/insert-comic-name-audio.webp?no-inline";
import nameDate from "../components/ComicTile/images/insert-comic-name-date.webp?no-inline";
import nameFiles from "../components/ComicTile/images/insert-comic-name-files.webp?no-inline";
import namePhotoFrame from "../components/ComicTile/images/insert-comic-name-photo-frame.webp?no-inline";
import nameNotification from "../components/ComicTile/images/insert-comic-name-notification.webp?no-inline";
import nameTime from "../components/ComicTile/images/insert-comic-name-time.webp?no-inline";
import nameWeather from "../components/ComicTile/images/insert-comic-name-weather.webp?no-inline";
import notification from "../components/ComicTile/images/insert-comic-notification.webp?no-inline";
import photoFrame from "../components/ComicTile/images/insert-comic-photo-frame.webp?no-inline";
import time from "../components/ComicTile/images/insert-comic-time.webp?no-inline";
import weather from "../components/ComicTile/images/insert-comic-weather.webp?no-inline";
import type { InsertOptionId } from "./insertOptions";
import type { NameImage, TileSticker } from "./tileSticker";

export interface ComicTileLook {
  /** La forma de la viñeta (`clip-path`). */
  shape: string;
  /** El fondo, en CSS: puntos de imprenta o rayos. */
  background: string;
  sticker: TileSticker;
  name: NameImage;
  /** Dónde va la cartela del nombre: algunas se salen de la viñeta. */
  captionTop: number;
  captionLeft: number;
}

/** Los puntos de imprenta de un cómic, de `dot` sobre `base`. */
const halftone = (base: string, dot: string) =>
  `radial-gradient(${dot} 2.2px, transparent 2.7px) 0 0 / 9px 9px ${base}`;

/** Cómic: cada opción es una viñeta. */
export const COMIC_TILES: Record<InsertOptionId, ComicTileLook> = {
  files: {
    shape: "polygon(0 0, 100% 0, 94% 100%, 0 100%)",
    background: halftone("#1c6dd0", "#4a92e6"),
    sticker: { src: files, width: 160, height: 158, top: 42, left: 2 },
    name: { src: nameFiles, width: 70 },
    captionTop: -3,
    captionLeft: -3,
  },
  weather: {
    shape: "polygon(5% 0, 100% 0, 100% 100%, 2.5% 92%)",
    background: halftone("#fff", "#8edcf7"),
    sticker: { src: weather, width: 114, height: 102, top: 0, right: -3 },
    name: { src: nameWeather, width: 43 },
    captionTop: -3,
    captionLeft: 6,
  },
  audio: {
    shape: "polygon(2.5% 0, 100% 8%, 100% 100%, 0 100%)",
    background: halftone("#ffd91a", "#ffb01f"),
    sticker: { src: audio, width: 126, height: 90, top: 15, right: -5 },
    name: { src: nameAudio, width: 43 },
    captionTop: -1,
    captionLeft: 2,
  },
  photoFrame: {
    shape: "polygon(0 6%, 100% 0, 98.5% 100%, 0 95%)",
    background: halftone("#23b36b", "#5dd195"),
    sticker: { src: photoFrame, width: 256, height: 108, top: -4, right: 4 },
    name: { src: namePhotoFrame, width: 52 },
    captionTop: -1,
    captionLeft: -3,
  },
  notification: {
    shape: "none",
    background: halftone("#f0382b", "#c5241a"),
    sticker: { src: notification, width: 232, height: 108, top: -4, right: 0 },
    name: { src: nameNotification, width: 97 },
    captionTop: -1,
    captionLeft: -3,
  },
  time: {
    shape: "polygon(0 0, 94% 0, 100% 100%, 0 100%)",
    background:
      "repeating-conic-gradient(from 4deg at 62% 58%, #35c4f0 0 12deg, #a5e6fb 12deg 24deg)",
    sticker: { src: time, width: 101, height: 103, top: -2, right: 12 },
    name: { src: nameTime, width: 39 },
    captionTop: -1,
    captionLeft: -3,
  },
  date: {
    shape: "polygon(0 0, 100% 0, 100% 100%, 6% 100%)",
    background: halftone("#ff6fb0", "#ff9bcb"),
    sticker: { src: date, width: 89, height: 100, top: 0, right: 8, tilt: 4 },
    name: { src: nameDate, width: 43 },
    captionTop: -1,
    captionLeft: -3,
  },
};
