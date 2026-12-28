import audio from "../components/MosaicTile/images/insert-mosaic-audio.webp?no-inline";
import date from "../components/MosaicTile/images/insert-mosaic-date.webp?no-inline";
import notification from "../components/MosaicTile/images/insert-mosaic-notification.webp?no-inline";
import photoFrame from "../components/MosaicTile/images/insert-mosaic-photo-frame.webp?no-inline";
import photoBack from "../components/MosaicTile/images/insert-mosaic-photo-back.webp?no-inline";
import photoFront from "../components/MosaicTile/images/insert-mosaic-photo-front.webp?no-inline";
import time from "../components/MosaicTile/images/insert-mosaic-time.webp?no-inline";
import weather from "../components/MosaicTile/images/insert-mosaic-weather.webp?no-inline";
import type { InsertOptionId } from "./insertOptions";
import type { TileSticker } from "./tileSticker";

export interface MosaicTileLook {
  background: string;
  color: string;
  stickers: readonly TileSticker[];
}

/** Mosaico: cada opción, de un color y con los stickers de la propia app. */
export const MOSAIC_TILES: Record<InsertOptionId, MosaicTileLook> = {
  files: {
    background: "#5a3fa8",
    color: "#fff",
    stickers: [
      { src: photoBack, width: 106, height: 125, top: 62, left: 8, tilt: -10 },
      { src: photoFront, width: 118, height: 139, top: 76, left: 66, tilt: 8 },
    ],
  },
  weather: {
    background: "#2f7fd6",
    color: "#fff",
    stickers: [
      { src: weather, width: 100, height: 100, top: 18, right: -8, tilt: 8 },
    ],
  },
  audio: {
    background: "#ffd3df",
    color: "#4a1024",
    stickers: [
      { src: audio, width: 128, height: 83, top: 22, right: -10, tilt: -8 },
    ],
  },
  photoFrame: {
    background: "#0d6a78",
    color: "#fff",
    stickers: [{ src: photoFrame, width: 256, height: 108, top: 0, right: 0 }],
  },
  notification: {
    background: "#1f7a45",
    color: "#fff",
    stickers: [
      {
        src: notification,
        width: 226,
        height: 101,
        top: 9,
        right: -4,
        tilt: -2,
      },
    ],
  },
  time: {
    background: "#ffb340",
    color: "#3a2300",
    stickers: [
      { src: time, width: 112, height: 112, top: 14, right: -10, tilt: 8 },
    ],
  },
  date: {
    background: "#c22f34",
    color: "#fff",
    stickers: [
      { src: date, width: 98, height: 110, top: 12, right: 2, tilt: 8 },
    ],
  },
};
