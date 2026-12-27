// El nombre, la dirección y los textos con los que la app se presenta fuera de
// ella: la pestaña del navegador, Google, la vista previa al compartir el
// enlace y la app instalada. Están en un solo sitio para poder cambiar el
// nombre o el dominio de una vez: los usan vite.config.js (index.html y el
// manifest), el título de la pantalla de inicio y los tests. Son constantes
// sueltas, no un objeto, para que el inicio solo se lleve el nombre.

export const SITE_NAME = "Lienzi";

/** El nombre bajo el icono de la app instalada, donde cabe poco. */
export const SITE_SHORT_NAME = "Lienzi";

/** Sin la barra final. */
export const SITE_URL = "https://lienzi.com";

/**
 * La página de Ko-fi del botón «¿Me regalas un café?», en el inicio y en el
 * menú ⋮ del editor. Con `null` no sale en ninguno. Para mostrarlo, pon la dirección cuando la página ya pueda
 * cobrar (ver PENDIENTES.md): "https://ko-fi.com/eligarc".
 */
export const KOFI_URL: string | null = null;

export const KOFI_LABEL = "¿Me regalas un café?";

export const SITE_TITLE = `${SITE_NAME}: editor de fotos y videos con stickers y música`;

export const SITE_DESCRIPTION =
  "Edita fotos y videos en el navegador con textos, pinceles, stickers animados, filtros y música. Gratis, sin cuenta y sin marca de agua.";

/**
 * La imagen de la vista previa al compartir: 1200 × 630, en public/. Es JPG
 * para que pese poco (WhatsApp no muestra las de más de ~300 kB) y para que el
 * service worker no la guarde: solo precarga png, svg, ico, js, css y html.
 */
export const SITE_IMAGE_PATH = "/og-image.jpg";

/** Para los lectores de pantalla, en la vista previa. */
export const SITE_IMAGE_ALT =
  "Lienzi: fotos y videos con stickers y música, rodeado de ejemplos de lo que se puede añadir: una canción, el clima, la fecha, la hora y una notificación.";
