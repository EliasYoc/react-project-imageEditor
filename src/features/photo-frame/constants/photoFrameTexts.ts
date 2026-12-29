import type {
  PhotoFrameDesign,
  StickerColor,
} from "../../../editor/model/types";

/** Los textos del panel «Marco», los del boceto aprobado. */
export const PHOTO_FRAME_TEXTS = {
  panelTitle: "Marco",
  edit: "Editar el marco",
  title: "Título",
  noTitle: "Sin título",
  changePhoto: "Cambiar foto",
  /** El nombre de la vista previa para el lector de pantalla (no se ve). */
  movePhoto: "Mover la foto (arrastra o usa las flechas)",
  zoom: "Acercar la foto",
  /** El nombre del icono de ayuda para el lector de pantalla (no se ve). */
  aboutMoving: "Sobre mover la foto",
  movingHelp:
    "Arrastra la foto en la vista previa para moverla dentro del marco. Si la acercas, se mueve en todas las direcciones.",
  showDate: "Mostrar la fecha",
  noPhotoDate: "Esta foto no trae su fecha: puedes ponerla tú.",
  date: "Fecha",
  color: "Color",
  design: "Marco",
  useInAll: "Usar en todos",
  confirmUseInAll: "¿Usar este marco en todos?",
} as const;

/** Lo que cabe escribir en el título. */
export const MAX_TITLE_LENGTH = 30;

/** Con menos marcos, «Usar en todos» no sale (lo pidió el dueño). */
export const MIN_FRAMES_FOR_USE_IN_ALL = 4;

export const PHOTO_FRAME_LABELS: Record<PhotoFrameDesign, string> = {
  polaroid: "Polaroid",
  explorer: "Explorador",
  classic: "Cuadro",
  clothesline: "Tendedero",
  film: "Película",
  stamp: "Sello",
  wanted: "Se busca",
  newspaper: "Periódico",
  window: "Ventana",
  post: "Publicación",
  papelPicado: "Papel picado",
  album: "Álbum",
};

/** El nombre de cada color de «Color» para el lector de pantalla. */
export const PHOTO_FRAME_COLOR_NAMES: Record<
  PhotoFrameDesign,
  Record<StickerColor, string>
> = {
  polaroid: ["Blanco", "Rosa", "Negro"],
  explorer: ["Rojo", "Azul", "Amarillo"],
  classic: ["Dorado", "Madera", "Blanco"],
  clothesline: ["Blanco", "Kraft", "Con luces"],
  film: ["Negro", "Sepia", "Azul"],
  stamp: ["Azul", "Rojo", "Verde"],
  wanted: ["Pergamino", "Kraft", "Gris"],
  newspaper: ["Gris", "Crema", "Salmón"],
  window: ["Azul", "Rosa", "Menta"],
  post: ["Claro", "Oscuro", "Lila"],
  papelPicado: ["Rosa", "Naranja", "Turquesa"],
  album: ["Kraft", "Negro", "Cuadrícula"],
};
