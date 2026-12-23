import {
  AudioLines,
  Ban,
  CassetteTape,
  DiscAlbum,
  SquarePlay,
  createLucideIcon,
  type LucideIcon,
} from "lucide-react";
import type {
  MusicCardStyle,
  MusicCardTone,
} from "../../../editor/model/types";

/** La Píldora: una cápsula con la carátula y dos líneas de texto. */
const Pill = createLucideIcon("music-card-pill", [
  [
    "rect",
    { x: "1.5", y: "7", width: "21", height: "10", rx: "5", key: "body" },
  ],
  [
    "rect",
    { x: "4", y: "9.5", width: "5", height: "5", rx: "1.2", key: "cover" },
  ],
  ["path", { d: "M11.5 10.6h6.5", key: "title" }],
  ["path", { d: "M11.5 13.6h4", key: "artist" }],
]);

/** La Polaroid: una foto instantánea, un poco torcida. */
const Polaroid = createLucideIcon("music-card-polaroid", [
  [
    "rect",
    {
      x: "5",
      y: "2.5",
      width: "14",
      height: "19",
      rx: "1.5",
      transform: "rotate(-7 12 12)",
      key: "frame",
    },
  ],
  [
    "rect",
    {
      x: "7.5",
      y: "5",
      width: "9",
      height: "9",
      transform: "rotate(-7 12 12)",
      key: "photo",
    },
  ],
]);

interface MusicCardOption {
  label: string;
  icon: LucideIcon;
}

/** Cada estilo de la tarjeta en el panel Audio. */
export const MUSIC_CARD_STYLE_OPTIONS: Record<MusicCardStyle, MusicCardOption> =
  {
    pill: { label: "Píldora", icon: Pill },
    player: { label: "Reproductor", icon: SquarePlay },
    vinyl: { label: "Vinilo", icon: DiscAlbum },
    cassette: { label: "Casete", icon: CassetteTape },
    polaroid: { label: "Polaroid", icon: Polaroid },
    wave: { label: "Onda", icon: AudioLines },
  };

/** La opción que quita la tarjeta. */
export const NO_MUSIC_CARD_OPTION: MusicCardOption = {
  label: "Sin tarjeta",
  icon: Ban,
};

export const MUSIC_CARD_TONE_LABELS: Record<MusicCardTone, string> = {
  cover: "Carátula",
  light: "Claro",
  dark: "Oscuro",
};

export const MUSIC_CARD_TEXTS = {
  heading: "Tarjeta en el lienzo",
  tone: "Color",
  styleButton: "Estilo de la tarjeta",
};
