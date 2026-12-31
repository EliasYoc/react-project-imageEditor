import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

/** Las filas que se abren encima de la barra del texto. */
export type TextRowId = "font" | "filter" | "animation" | "mainColor";

interface TextRowState {
  /** La que está abierta: solo cabe una. */
  openRow: TextRowId | null;
  /** Abre la fila, en el sitio de la otra, o la cierra si ya lo estaba. */
  toggle: (row: TextRowId) => void;
}

/**
 * Lo comparten los botones «Fuente», «Filtros», «Animación» y «Color
 * principal», dentro de la barra, y las filas, fuera de ella. Solo lo cambian
 * los botones: al elegir otro texto, la fila sigue como estaba.
 */
export const textRowStore = createStore<TextRowState>()((set) => ({
  openRow: null,
  toggle: (row) =>
    set(({ openRow }) => ({ openRow: openRow === row ? null : row })),
}));

export const useTextRowStore = <T>(selector: (state: TextRowState) => T) =>
  useStore(textRowStore, selector);
