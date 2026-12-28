import { useEffect, useState } from "react";
import { INSERT_THEMES, type InsertTheme } from "../constants/insertThemes";
import {
  readSavedInsertTheme,
  saveInsertTheme,
} from "../utils/savedInsertTheme";

const themeAfter = (theme: InsertTheme) =>
  INSERT_THEMES[(INSERT_THEMES.indexOf(theme) + 1) % INSERT_THEMES.length];

/** Las deja en la caché del navegador, sin quitarle sitio a lo demás. */
const downloadImages = (theme: InsertTheme) => {
  for (const src of theme.images) {
    const image = new Image();
    image.fetchPriority = "low";
    image.src = src;
  }
};

/**
 * El diseño del menú «Insertar», que elige el usuario y se recuerda. Sus
 * imágenes se descargan antes de abrir el menú; las del siguiente, al abrirlo,
 * para que cambiar de diseño no enseñe la rejilla a medias.
 */
export const useInsertTheme = (isMenuOpen: boolean) => {
  const [theme, setTheme] = useState(readSavedInsertTheme);
  const nextTheme = themeAfter(theme);

  useEffect(() => downloadImages(theme), [theme]);
  useEffect(() => {
    if (isMenuOpen) downloadImages(nextTheme);
  }, [isMenuOpen, nextTheme]);

  const showNextTheme = () => {
    setTheme(nextTheme);
    saveInsertTheme(nextTheme);
  };
  return { theme, showNextTheme };
};
