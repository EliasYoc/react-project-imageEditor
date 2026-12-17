import { ANNOUNCEMENT } from "../constants/announcement";

/** Guarda la fecha de la última novedad vista: un solo valor, que se pisa. */
export const SEEN_STORAGE_KEY = "editor:novedad-vista";

/**
 * Ya usaba la app antes de esta carga: un service worker solo controla la
 * página a partir de la segunda visita. Distingue a quien actualiza desde una
 * versión sin novedades (no tiene nada guardado) de quien entra por primera
 * vez.
 */
const isReturningVisitor = () =>
  "serviceWorker" in navigator && navigator.serviceWorker.controller !== null;

export const saveAnnouncementAsSeen = () => {
  try {
    localStorage.setItem(SEEN_STORAGE_KEY, ANNOUNCEMENT.date);
  } catch {
    // Con el almacenamiento bloqueado no se puede recordar: el aviso se cierra
    // igual, y `hasUnseenAnnouncement` tampoco podrá leer (no volverá a salir).
  }
};

/**
 * Si hay que enseñar el aviso. A quien entra por primera vez no: para esa
 * persona todo es nuevo. Queda como vista, y el aviso saldrá con la siguiente.
 */
export const hasUnseenAnnouncement = (): boolean => {
  let seenDate: string | null;
  try {
    seenDate = localStorage.getItem(SEEN_STORAGE_KEY);
  } catch {
    // Sin poder recordar que se vio, saldría en cada visita: mejor ninguna.
    return false;
  }
  if (seenDate === null && !isReturningVisitor()) {
    saveAnnouncementAsSeen();
    return false;
  }
  return seenDate !== ANNOUNCEMENT.date;
};
