/*
 * Los tipos de la notificación animada. Son del núcleo, no de la app: quien
 * lo use traduce sus datos a estos (así la carpeta se puede copiar a otro
 * proyecto sin nada más).
 */

/**
 * Qué dice la notificación: cambia el icono y el color. «none» no lleva
 * icono, y su título va del color del texto.
 */
export type ToastKind = "success" | "error" | "warning" | "info" | "none";

/** Fondo claro u oscuro. */
export type ToastTheme = "light" | "dark";

/**
 * Dónde se apoya. Las de arriba se abren hacia abajo y las de abajo, hacia
 * arriba; la cápsula del título se alinea a la izquierda, al centro o a la
 * derecha de la caja.
 */
export type ToastAnchor =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

/** Un color sin transparencia, con canales de 0 a 255. */
export interface ToastRgb {
  r: number;
  g: number;
  b: number;
}

/** Todo lo que hace falta para dibujar una notificación y saber cuánto dura. */
export interface ToastConfig {
  kind: ToastKind;
  /** El título. Vacío, la cápsula solo muestra el icono. */
  title: string;
  /** La descripción. Vacía, no se abre la caja: solo sale la cápsula. */
  description: string;
  /** Si empieza con un círculo que gira y `loadingText` antes del mensaje. */
  isLoading: boolean;
  loadingText: string;
  /** Cuánto gira el círculo, en segundos (si `isLoading`). */
  loadingSeconds: number;
  /** Cuánto se queda abierta, en segundos. */
  staySeconds: number;
  theme: ToastTheme;
  /**
   * El color va en el fondo, y el texto y el icono, en blanco o negro (el
   * que mejor se lea). Con el tema claro, el color es vivo; con el oscuro,
   * intenso.
   */
  hasColorBackground: boolean;
  anchor: ToastAnchor;
  /** El color del icono y del título; null, el primer tono de su tipo. */
  accent: ToastRgb | null;
}
