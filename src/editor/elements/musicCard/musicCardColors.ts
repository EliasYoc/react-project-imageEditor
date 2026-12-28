import type { MusicCardColor, MusicCardTone } from "../../model/types";

/** Los colores de la tarjeta con lista: «Carátula» sale de la imagen. */
export type ListedMusicCardTone = Exclude<MusicCardTone, "cover">;

interface MusicCardColorPair {
  background: string;
  /** Las barras y la onda (null: las del color de la carátula). */
  accent: string | null;
}

/**
 * Los fondos que se pueden elegir en «Claro» y en «Oscuro». Van en el mismo
 * orden, para que al pasar de uno a otro se conserve el tono: rosa claro y
 * vino, celeste y azul marino…
 */
export const MUSIC_CARD_COLORS: Record<
  ListedMusicCardTone,
  Record<MusicCardColor, MusicCardColorPair>
> = {
  light: {
    0: { background: "#ffffff", accent: null },
    1: { background: "#ffd3de", accent: "#c2255c" },
    2: { background: "#ffd9bd", accent: "#b8440a" },
    3: { background: "#ffeda6", accent: "#876000" },
    4: { background: "#c9efd2", accent: "#1f7a3d" },
    5: { background: "#c9e2ff", accent: "#1d5fc4" },
    6: { background: "#e0d3ff", accent: "#6a3fc9" },
  },
  dark: {
    0: { background: "#151515", accent: null },
    1: { background: "#651736", accent: "#ff8fb0" },
    2: { background: "#6b3112", accent: "#ffab7a" },
    3: { background: "#554208", accent: "#f5cf5b" },
    4: { background: "#124a2e", accent: "#7fe0a3" },
    5: { background: "#16396f", accent: "#8fbfff" },
    6: { background: "#42237a", accent: "#c3a6ff" },
  },
};

export const MUSIC_CARD_COLOR_LIST: readonly MusicCardColor[] = [
  0, 1, 2, 3, 4, 5, 6,
];
