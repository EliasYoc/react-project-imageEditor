import { INSERT_THEMES, type InsertTheme } from "../constants/insertThemes";

/** Guarda el `id` del diseño elegido para el menú «Insertar». */
export const THEME_STORAGE_KEY = "editor:diseno-insertar";

export const saveInsertTheme = (theme: InsertTheme) => {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme.id);
  } catch {
    // Con el almacenamiento bloqueado, el diseño dura hasta recargar.
  }
};

/** El diseño elegido, o el primero si no se ha elegido o ya no existe. */
export const readSavedInsertTheme = (): InsertTheme => {
  let savedId: string | null = null;
  try {
    savedId = localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    // Con el almacenamiento bloqueado no hay ninguno guardado.
  }
  return INSERT_THEMES.find(({ id }) => id === savedId) ?? INSERT_THEMES[0];
};
