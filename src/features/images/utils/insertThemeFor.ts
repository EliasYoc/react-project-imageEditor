import { INSERT_THEMES } from "../constants/insertThemes";

/** El diseño del menú «Insertar» que toca en el mes de `date`. */
export const insertThemeFor = (date: Date) =>
  INSERT_THEMES[date.getMonth() % INSERT_THEMES.length];
