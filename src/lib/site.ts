// El nombre, la dirección y los textos con los que la app se presenta fuera de
// ella: la pestaña del navegador, Google, la vista previa al compartir el
// enlace y la app instalada. Están en un solo sitio para poder cambiar el
// nombre o el dominio de una vez: los usan vite.config.js (index.html y el
// manifest), el título de la pantalla de inicio y los tests. Son constantes
// sueltas, no un objeto, para que el inicio solo se lleve el nombre.

export const SITE_NAME = "Editor de imágenes";

/** El nombre bajo el icono de la app instalada, donde cabe poco. */
export const SITE_SHORT_NAME = "Editor";

/** Sin la barra final. */
export const SITE_URL = "https://editoryoc.vercel.app";

export const SITE_TITLE = `${SITE_NAME}: fotos y videos con stickers y música`;

export const SITE_DESCRIPTION =
  "Edita fotos y videos en el navegador con textos, pinceles, stickers animados, filtros y música. Gratis, sin cuenta y sin marca de agua.";
