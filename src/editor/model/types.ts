/**
 * Modelo del documento del editor: la ÚNICA fuente de verdad del dibujo.
 *
 * Todo se guarda en coordenadas del DOCUMENTO (píxeles de la imagen), nunca de
 * la pantalla: así el zoom, el tamaño de la ventana o la resolución de
 * exportación no cambian el dibujo.
 */

import type { ToastTone } from "../../lib/canvasToast/toastColors";
import type { ToastConfig } from "../../lib/canvasToast/toastTypes";
import { isTouchDevice } from "../../lib/isTouchDevice";
import type { FontId } from "../elements/fonts";

/**
 * Dónde está la app: en el inicio o en una sección del editor. «Reproductor»
 * (`player`) solo existe con un video abierto.
 */
export type Mode = "home" | "player" | "draw" | "text";
export type EditorMode = Exclude<Mode, "home">;
/**
 * Qué está haciendo la app. `exportingVideo` va aparte de `exporting` porque
 * tarda: no se tapa la pantalla, el avance se ve en el diálogo de exportar.
 */
export type Status =
  | "idle"
  | "loading"
  | "loadingVideo"
  | "loadingDrawing"
  | "exporting"
  | "exportingVideo";

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

// ---------------------------------------------------------------- pinceles

/** Presets de pincel (sus parámetros están en editor/engine/brushes/presets.ts). */
export type BrushPresetId =
  | "pen"
  | "marker"
  | "pencil"
  | "chalk"
  | "airbrush"
  | "spray"
  | "highlighter"
  | "calligraphy"
  | "neon"
  | "shapes"
  | "blur"
  | "graphite"
  | "watercolor"
  | "wetWatercolor"
  | "wetBlender"
  | "eraserHard"
  | "eraserSoft";

/**
 * Figura que estampa el pincel de formas. "mix" elige una de las demás al
 * azar en cada sello.
 */
export type StampShape = "circle" | "square" | "triangle" | "star" | "mix";

/** Ajustes que el usuario cambia; cada preset recuerda los suyos. */
export interface BrushSettings {
  /** Diámetro en píxeles del documento. */
  size: number;
  /** Opacidad del trazo completo, de 0 a 1. */
  opacity: number;
  /** Estabilización, de 0 (nada) a 1 (máxima). */
  stabilizer: number;
}

export interface BrushState {
  presetId: BrushPresetId;
  /** Último pincel y último borrador usados (para alternar entre ambos). */
  lastDrawPresetId: BrushPresetId;
  lastEraserPresetId: BrushPresetId;
  /** Color compartido por todos los pinceles (la transparencia es la opacidad). */
  color: Rgba;
  /** Figura del pincel de formas (los demás pinceles no la usan). */
  shape: StampShape;
  settings: Record<BrushPresetId, BrushSettings>;
}

// ---------------------------------------------------------------- trazos

/** Punto de un trazo en píxeles del documento. */
export interface StrokePoint extends Point {
  /** Presión de 0 a 1 (el ratón no tiene presión: se guarda 0.5). */
  pressure: number;
}

/**
 * Un trazo es un VECTOR: los puntos que recorrió el puntero (ya estabilizados)
 * y el pincel con el que se hizo. El raster de la pantalla se genera a partir
 * de aquí, así que se puede volver a pintar a cualquier resolución (p. ej. al
 * exportar) y siempre igual (la variación aleatoria usa `seed`).
 */
export interface StrokeEntry {
  whatTask: "stroke";
  id: string;
  brush: BrushPresetId;
  color: Rgba;
  /** Diámetro en píxeles del documento. */
  size: number;
  /** Opacidad del trazo completo, de 0 a 1. */
  opacity: number;
  seed: number;
  /**
   * Los puntos llevan presión: la de un lápiz que la mide o, en los pinceles
   * que la simulan (`simulatedPressure.ts`), la calculada con la velocidad
   * del dedo o del ratón.
   */
  hasPressure: boolean;
  /** Figura estampada: solo en los trazos del pincel de formas. */
  shape?: StampShape;
  /**
   * Botón «Rellenar»: el trazo cubre todo el lienzo (no sigue `points`, que
   * va vacío). Pinta, desenfoca o borra según el pincel, con su opacidad.
   */
  isFill?: boolean;
  points: StrokePoint[];
}

// ---------------------------------------------------------------- elementos

/**
 * Posición, giro y escala de un elemento en píxeles del DOCUMENTO (como los
 * trazos): no dependen de la pantalla, el zoom ni la resolución de salida.
 */
interface BaseElement {
  id: string;
  /** Orden de apilado: el mayor queda encima. */
  zIndex: number;
  /** Esquina superior izquierda (antes de girar), en píxeles del documento. */
  x: number;
  y: number;
  /** Giro en grados. */
  rotation: number;
  /** Escala uniforme. */
  scale: number;
  /** Volteado en horizontal (en espejo), sin moverse de su sitio. */
  isFlipped: boolean;
}

export type TextAlign = "left" | "center" | "right";

/*
 * Las medidas de contorno, sombra y caja van en PROPORCIÓN al tamaño de
 * letra: al cambiar el tamaño o escalar el texto, el estilo se mantiene.
 */

export interface TextStroke {
  isEnabled: boolean;
  /**
   * Color elegido en «Fuente y estilo». null = «Contraste automático»: negro
   * o blanco, el que contrasta con el relleno del texto. No se guarda: se
   * calcula al pintar (`paintedStrokeColor`).
   */
  customColor: Rgba | null;
  /** Grosor del contorno respecto al tamaño de letra. */
  width: number;
}

export interface TextShadow {
  isEnabled: boolean;
  color: Rgba;
  /** Desenfoque respecto al tamaño de letra. */
  blur: number;
  /** Desplazamiento (abajo a la derecha) respecto al tamaño de letra. */
  offset: number;
}

export interface TextBackground {
  isEnabled: boolean;
  color: Rgba;
  /** Margen interior respecto al tamaño de letra. */
  padding: number;
  /** Radio de las esquinas respecto al tamaño de letra. */
  radius: number;
  /**
   * «Fondo líquido»: al acercarse a la caja de otro texto que también lo
   * tiene, las dos se funden.
   */
  isGooey: boolean;
  /**
   * «Fondo desenfocado»: lo que hay debajo de la caja se ve desenfocado, como
   * a través de un vidrio esmerilado. No se combina con `isGooey`: el botón de
   * cada uno se desactiva con el otro.
   */
  isBlurred: boolean;
  /** Intensidad del desenfoque, de 0 a 1 (ver `blurGrid`). */
  blur: number;
  /**
   * La opacidad de la caja mientras tiene «Fondo desenfocado», en vez de la de
   * `color`: así, al quitarlo, vuelve la que tenía (ver `paintedBoxColor`).
   */
  blurredOpacity: number;
}

/**
 * Los tres diseños de un texto, por dónde va su color principal:
 * - "textOnly": sin caja, en las letras;
 * - "coloredBox": en la caja, y las letras llevan el que lo acompaña;
 * - "coloredText": en las letras, y la caja lleva el que lo acompaña.
 */
export type TextDesign = "textOnly" | "coloredBox" | "coloredText";

/**
 * Lo último que se eligió en la barra del texto de lo que también está en el
 * panel «Fuente y estilo».
 */
export interface TextBarStyle {
  fontId?: FontId;
  hasStroke?: boolean;
  hasShadow?: boolean;
  design?: TextDesign;
  mainColor?: Rgba;
  /** null = «Sin animación». */
  animationId?: TextAnimationId | null;
}

/**
 * Filtro animado de las letras de un texto (ver `engine/textFilters`):
 * Purpurina, Desintegrar, Destellos, Neón, Reflejo, Píxel, Glitch, Arcoíris,
 * Fuego, Metal, Ondas o Garabato.
 */
export type TextFilterId =
  | "glitter"
  | "dissolve"
  | "sparkles"
  | "neon"
  | "shine"
  | "pixel"
  | "glitch"
  | "rainbow"
  | "fire"
  | "metal"
  | "waves"
  | "scribble";

/**
 * Animación con la que entran las letras de un texto (ver
 * `elements/textAnimation`): Máquina de escribir, Pop, Salto, Suave, Revelar,
 * Ola, Caída, Impacto, Enfoque, Reunir, Descifrar y Karaoke.
 */
export type TextAnimationId =
  | "typewriter"
  | "pop"
  | "jump"
  | "soft"
  | "reveal"
  | "wave"
  | "drop"
  | "impact"
  | "focus"
  | "gather"
  | "decode"
  | "karaoke";

/** Por dónde entra un texto: letra a letra, palabra a palabra o línea a línea. */
export type TextAnimationUnit = "letter" | "word" | "line";

export type TextAnimationSpeed = "slow" | "normal" | "fast";

/** La animación de entrada de un texto y lo que se le cambió. */
export interface TextAnimation {
  /** Quitada, recuerda lo que se le cambió para cuando se vuelva a poner. */
  isEnabled: boolean;
  id: TextAnimationId;
  speed: TextAnimationSpeed;
  /** null = por lo que entra esa animación (`TEXT_ANIMATION_TRAITS`). */
  unit: TextAnimationUnit | null;
  /** Lo que tarda en entrar, como mucho, en segundos; null = sin máximo. */
  maxSeconds: number | null;
  /**
   * La caja de fondo crece con lo que va entrando; si no, está entera desde el
   * principio. Con «Fondo líquido» no crece nunca.
   */
  hasGrowingBox: boolean;
}

export interface TextStyle {
  /** Fuente (ver editor/elements/fonts.ts). */
  fontId: FontId;
  /** Tamaño de letra en píxeles del documento. */
  fontSize: number;
  fontWeight: number;
  /**
   * El color de las letras según el diseño (ver `textDesign.ts`): el
   * principal o el que lo acompaña. Se pinta solo si no hay `customColor`.
   */
  color: Rgba;
  /**
   * «Color propio» elegido en «Fuente y estilo»: se pinta en lugar de
   * `color`, y la caja ya no lo cambia. null = color automático.
   */
  customColor: Rgba | null;
  /** Con caja, si el color principal va en las letras; si no, va en la caja. */
  isMainColorInText: boolean;
  align: TextAlign;
  /** Interlineado (1 = líneas pegadas). */
  lineHeight: number;
  /**
   * Interletrado: espacio de más entre las letras, respecto al tamaño de
   * letra (0 = el normal de la fuente; negativo, más juntas).
   */
  letterSpacing: number;
  stroke: TextStroke;
  shadow: TextShadow;
  background: TextBackground;
  /**
   * Relleno con degradado (lineal o radial) en lugar del color; null = color
   * sólido. La geometría es la de CSS dentro de la caja del texto.
   */
  gradient: Gradient | null;
  /**
   * Filtro de las letras; null = ninguno. La caja de fondo no lo lleva. Los
   * dibujos guardados antes de que hubiera filtros no lo tienen.
   */
  filter?: TextFilterId | null;
  /**
   * Cómo entra el texto al reproducirlo (ver `textAnimationOf`). No la
   * tienen los textos a los que nunca se les puso una.
   */
  animation?: TextAnimation;
  /**
   * No se pinta: es para que «Restablecer» de «Fuente y estilo» quite solo lo
   * cambiado en el panel y vuelva a esto. Lo que falta no se tocó en la barra.
   */
  barStyle?: TextBarStyle;
}

export interface TextElement extends BaseElement, TextStyle {
  whatTask: "text";
  text: string;
  /** Ancho de ajuste en píxeles del documento; null = ancho automático. */
  width: number | null;
}

export interface ImageElement extends BaseElement {
  whatTask: "image";
  /** URL de la imagen (blob:). */
  src: string;
  /** Tamaño sin escalar, en píxeles del documento. */
  width: number;
  height: number;
  /** Cómo se mueve. Se mira una vez, al insertarla. */
  animation: ImageAnimation;
}

/**
 * Cómo se mueve una imagen del documento:
 * - "none": quieta. También un GIF en un navegador que no sabe animarlo
 *   (sin `ImageDecoder`, como Safari);
 * - "frames": un GIF (o WebP/PNG animado), fotograma a fotograma;
 * - "lottie": un sticker Lottie (.json, o .tgs de Telegram), que se dibuja
 *   con lottie-web en el fotograma de cada momento.
 */
export type ImageAnimation = "none" | "frames" | "lottie";

/**
 * Estilo de la tarjeta de la canción: Píldora, Reproductor, Vinilo, Casete,
 * Polaroid u Onda (ver `editor/elements/musicCard`).
 */
export type MusicCardStyle =
  "pill" | "player" | "vinyl" | "cassette" | "polaroid" | "wave";

/**
 * Color de la tarjeta de la canción: el de la carátula, claro u oscuro.
 */
export type MusicCardTone = "cover" | "light" | "dark";

/**
 * Cuál de los colores de «Claro» u «Oscuro» (`MUSIC_CARD_COLORS`), por su
 * posición. El 0 es el blanco o el negro. Con «Carátula» no se usa.
 */
export type MusicCardColor = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * La tarjeta de la canción: muestra el título, el artista y la carátula del
 * audio del documento (`audio`), que no se copian aquí. Hay una como mucho,
 * y solo si hay audio. Mide lo de su estilo (`MUSIC_CARD_SIZES`, en unidades
 * de tarjeta) por `scale`. No se voltea: el texto saldría al revés.
 */
export interface MusicCardElement extends BaseElement {
  whatTask: "musicCard";
  style: MusicCardStyle;
  tone: MusicCardTone;
  color: MusicCardColor;
}

/** Lo que hace falta para poner la tarjeta: queda centrada en `center`. */
export interface NewMusicCard {
  style: MusicCardStyle;
  center: Point;
  /** Píxeles del documento por unidad de tarjeta. */
  scale: number;
}

/** Lo que hace falta para insertar una imagen: queda centrada en `center`. */
export interface NewImage {
  src: string;
  width: number;
  height: number;
  center: Point;
  animation: ImageAnimation;
}

/**
 * Una notificación animada (ver `src/lib/canvasToast`): aparece en
 * `startSeconds`, se queda `staySeconds` y se va. Varias van una detrás de
 * otra, sin cruzarse. Mide `TOAST_WIDTH` unidades de ancho y el alto de su
 * cápsula y su caja, por `scale`. No se voltea: el texto saldría al revés.
 *
 * `x` e `y` son la esquina izquierda del lado de la cápsula: arriba si se
 * abre hacia abajo y abajo si se abre hacia arriba. Así, si la caja crece con
 * más texto, la cápsula no se mueve.
 */
export interface NotificationElement
  extends BaseElement, Omit<ToastConfig, "accent"> {
  whatTask: "notification";
  /**
   * Cuál de los tonos de su tipo lleva (`TOAST_KIND_TONES`). Se guarda la
   * posición: al cambiar de tipo, el segundo verde pasa a ser el segundo rojo.
   */
  tone: ToastTone;
  /** Cuándo aparece, en segundos desde el inicio del video que se exporta. */
  startSeconds: number;
}

/**
 * Diseño del sticker de clima: Soleado, Sol y nubes, Nublado, Lluvia,
 * Tormenta, Nieve, Niebla o Noche (ver `editor/elements/weather`).
 */
export type WeatherDesign =
  | "sunny"
  | "partlyCloudy"
  | "cloudy"
  | "rain"
  | "storm"
  | "snow"
  | "fog"
  | "night";

/** Grados Celsius o Fahrenheit. */
export type TemperatureUnit = "C" | "F";

/** Una temperatura entera en su unidad. */
export interface Temperature {
  value: number;
  unit: TemperatureUnit;
}

/**
 * El sticker de clima: una tarjeta cuadrada con una escena del tiempo y la
 * temperatura que escribe el usuario (sin conexión). Hay uno como mucho.
 * Mide `WEATHER_SIZE` unidades de lado por `scale`. No se voltea: la
 * temperatura saldría al revés.
 */
export interface WeatherElement extends BaseElement {
  whatTask: "weather";
  design: WeatherDesign;
  /**
   * La temperatura como la escribió el usuario, en la unidad en que la
   * escribió. La que se ve se calcula (`shownTemperature`): así, pasar a °F y
   * volver a °C no la cambia por el redondeo. `null` con el campo vacío: el
   * sticker sale sin temperatura, solo con su escena.
   */
  typed: Temperature | null;
  /** En qué unidad se muestra. */
  unit: TemperatureUnit;
  /** «Animado»; si no, «Quieto»: un momento fijo de su diseño. */
  isAnimated: boolean;
}

/** Lo que hace falta para poner el clima: queda centrado en `center`. */
export interface NewWeather {
  center: Point;
  /** Píxeles del documento por unidad del sticker. */
  scale: number;
  /** La unidad con que empieza (°F con el navegador en inglés de EE. UU.). */
  unit: TemperatureUnit;
}

/**
 * Diseño del sticker de hora: Grande, Píldora, Agujas, Volteo, Despertador,
 * Neón, Tarjeta o Píxel (ver `editor/elements/timeDate`).
 */
export type TimeDesign =
  "big" | "pill" | "hands" | "flip" | "alarm" | "neon" | "card" | "pixel";

/**
 * Diseño del sticker de fecha: Calendario, Mes, Semana, Sello, Cámara,
 * Elegante, Píldora o Etiqueta (ver `editor/elements/timeDate`).
 */
export type DateDesign =
  | "calendar"
  | "month"
  | "week"
  | "stamp"
  | "film"
  | "elegant"
  | "pill"
  | "label";

/** Cuál de los tres colores de su diseño lleva un sticker de hora o de fecha. */
export type StickerColor = 0 | 1 | 2;

/**
 * El sticker de hora: una hora fija, que el usuario puede cambiar (empieza
 * con la de ahora). Puede haber varios. Mide lo de su diseño y su formato
 * por `scale`. No se voltea: el texto saldría al revés.
 */
export interface TimeElement extends BaseElement {
  whatTask: "time";
  design: TimeDesign;
  color: StickerColor;
  /** De 0 a 23, también con el formato de 12 h. */
  hour: number;
  minute: number;
  /** Formato de 12 h (con «a. m.» o «p. m.»); si no, de 24 h. */
  isTwelveHour: boolean;
  /** «Animado»; si no, «Quieto»: un momento fijo de su diseño. */
  isAnimated: boolean;
}

/**
 * El sticker de fecha: un día que elige el usuario (empieza con el de hoy).
 * Puede haber varios. Mide lo de su diseño por `scale`. No se voltea.
 */
export interface DateElement extends BaseElement {
  whatTask: "date";
  design: DateDesign;
  color: StickerColor;
  year: number;
  /** De 1 a 12. */
  month: number;
  day: number;
}

/**
 * Lo que hace falta para poner un sticker de hora: su esquina y su escala
 * (las calcula quien lo pone, que conoce lo que mide cada diseño) y cómo
 * empieza. Empieza «Quieto».
 */
export type NewTime = Pick<
  TimeElement,
  "x" | "y" | "scale" | "design" | "color" | "hour" | "minute" | "isTwelveHour"
>;

/** Lo que hace falta para poner un sticker de fecha (como `NewTime`). */
export type NewDate = Pick<
  DateElement,
  "x" | "y" | "scale" | "design" | "color" | "year" | "month" | "day"
>;

/**
 * Diseño de un marco de foto: Polaroid, Explorador, Cuadro, Tendedero,
 * Película, Sello, Se busca, Periódico, Ventana, Publicación, Papel picado o
 * Álbum (ver `editor/elements/photoFrame`).
 */
export type PhotoFrameDesign =
  | "polaroid"
  | "explorer"
  | "classic"
  | "clothesline"
  | "film"
  | "stamp"
  | "wanted"
  | "newspaper"
  | "window"
  | "post"
  | "papelPicado"
  | "album";

/** Un día del calendario. */
export interface CalendarDay {
  year: number;
  /** De 1 a 12. */
  month: number;
  day: number;
}

/** Qué cuadrado de la foto se ve en su marco. */
export interface PhotoCrop {
  /**
   * Dónde está el cuadrado, de 0 a 1 en cada eje: 0 = pegado a la izquierda
   * (o arriba), 0,5 = en el centro y 1 = a la derecha (o abajo).
   */
  x: number;
  y: number;
  /** 1 = el cuadrado más grande que cabe en la foto; con 2, la mitad de lado. */
  zoom: number;
}

/**
 * Una foto con marco: cuadrada, con un título y la fecha en que se tomó.
 * Puede haber varias. Mide lo de su diseño por `scale`, tenga o no título y
 * fecha. No se voltea: el texto saldría al revés.
 */
export interface PhotoFrameElement extends BaseElement {
  whatTask: "photoFrame";
  /** URL de la foto original, entera (blob:). */
  src: string;
  crop: PhotoCrop;
  design: PhotoFrameDesign;
  color: StickerColor;
  /** Vacío, no sale. */
  title: string;
  /** El día que trae la foto; null si no lo trae. */
  photoDate: CalendarDay | null;
  /** El que escribe el usuario. Solo cuenta si la foto no trae el suyo. */
  customDate: CalendarDay | null;
  isDateShown: boolean;
}

/**
 * Lo que hace falta para poner una foto con marco: su esquina y su escala
 * (como `NewTime`), la foto y cómo empieza. Empieza sin título.
 */
export type NewPhotoFrame = Pick<
  PhotoFrameElement,
  "x" | "y" | "scale" | "src" | "crop" | "design" | "color" | "photoDate"
>;

export type EditorElement =
  | TextElement
  | ImageElement
  | MusicCardElement
  | NotificationElement
  | WeatherElement
  | TimeElement
  | DateElement
  | PhotoFrameElement;

/** Un elemento que se pinta con un archivo del usuario. */
export type SourceFileElement = ImageElement | PhotoFrameElement;

/**
 * Contenido del documento, en orden: trazos y elementos (texto, imágenes, la
 * tarjeta, las notificaciones, el clima, la hora, la fecha y los marcos).
 */
export type LogEntry = StrokeEntry | EditorElement;

export const isStroke = (entry: LogEntry): entry is StrokeEntry =>
  entry.whatTask === "stroke";

export const isEditorElement = (entry: LogEntry): entry is EditorElement =>
  entry.whatTask === "text" ||
  entry.whatTask === "image" ||
  entry.whatTask === "musicCard" ||
  entry.whatTask === "notification" ||
  entry.whatTask === "weather" ||
  entry.whatTask === "time" ||
  entry.whatTask === "date" ||
  entry.whatTask === "photoFrame";

export const isTimeElement = (
  entry: LogEntry | null | undefined
): entry is TimeElement => entry?.whatTask === "time";

export const isDateElement = (
  entry: LogEntry | null | undefined
): entry is DateElement => entry?.whatTask === "date";

/** Un sticker de hora o de fecha: los que tienen su panel por id. */
export const isTimeDateElement = (
  entry: LogEntry | null | undefined
): entry is TimeElement | DateElement =>
  isTimeElement(entry) || isDateElement(entry);

export const isPhotoFrameElement = (
  entry: LogEntry | null | undefined
): entry is PhotoFrameElement => entry?.whatTask === "photoFrame";

/**
 * El elemento se pinta con un archivo del usuario (`src`). El archivo no se
 * suelta mientras lo use alguno, y se guarda con el dibujo.
 */
export const hasSourceFile = (entry: LogEntry): entry is SourceFileElement =>
  entry.whatTask === "image" || entry.whatTask === "photoFrame";

export const isWeatherElement = (
  entry: LogEntry | null | undefined
): entry is WeatherElement => entry?.whatTask === "weather";

export const isMusicCardElement = (
  entry: LogEntry | null | undefined
): entry is MusicCardElement => entry?.whatTask === "musicCard";

export const isNotificationElement = (
  entry: LogEntry | null | undefined
): entry is NotificationElement => entry?.whatTask === "notification";

export const isTextElement = (
  entry: LogEntry | null | undefined
): entry is TextElement => entry?.whatTask === "text";

/** Un texto con caja de fondo y «Fondo líquido»: se puede fundir con otro. */
export const isGooeyText = (
  entry: LogEntry | null | undefined
): entry is TextElement =>
  isTextElement(entry) &&
  entry.background.isEnabled &&
  entry.background.isGooey;

/** Un texto con caja de fondo y «Fondo desenfocado». */
export const isBlurredText = (
  entry: LogEntry | null | undefined
): entry is TextElement =>
  isTextElement(entry) &&
  entry.background.isEnabled &&
  entry.background.isBlurred;

/** La animación de entrada que tiene puesta un texto; null: está desde el principio. */
export const textAnimationOf = ({ animation }: Pick<TextStyle, "animation">) =>
  animation?.isEnabled ? animation : null;

/** Si alguna caja desenfoca lo que tiene debajo: hay que seguir sus cambios. */
export const hasBlurredBox = (entries: readonly LogEntry[]) =>
  entries.some(isBlurredText);

/**
 * Cuántos textos pueden tener «Fondo líquido» a la vez, en un móvil o una
 * tableta (`touch`) y en un ordenador. Cada píxel del efecto mira todas las
 * cajas que tiene cerca: con muchas amontonadas, en un equipo lento el
 * arrastre iría a saltos. En un móvil lento ya se notaba con 5.
 */
export const MAX_GOOEY_TEXTS = { touch: 5, desktop: 8 } as const;

/** Cuántos textos pueden tener «Fondo líquido» en este equipo (`MAX_GOOEY_TEXTS`). */
export const maxGooeyTexts = () =>
  isTouchDevice() ? MAX_GOOEY_TEXTS.touch : MAX_GOOEY_TEXTS.desktop;

/** Si ya hay `maxGooeyTexts()` textos con «Fondo líquido», sin contar `exceptId`. */
export const isGooeyLimitReached = (
  log: readonly LogEntry[],
  exceptId?: string
) =>
  log.filter((entry) => entry.id !== exceptId && isGooeyText(entry)).length >=
  maxGooeyTexts();

// ---------------------------------------------------------------- fondo

/** Un video abierto como fondo del documento. */
export interface VideoSource {
  /**
   * El `<video>` que se reproduce: el lienzo pinta su fotograma actual. No
   * está en el DOM; su estado (pausa, posición, sonido) se lee de él mismo.
   */
  element: HTMLVideoElement;
  /** El archivo original: al exportar se vuelve a leer fotograma a fotograma. */
  file: File;
  /** URL de objeto del archivo; se libera al cerrar el documento. */
  url: string;
  /** Duración en segundos. */
  duration: number;
}

/**
 * Lo que se usa del video de fondo: su trozo y su volumen, en el lienzo y al
 * exportar. El segundo 0 del documento (textos que entran, notificaciones,
 * GIFs) es el principio del trozo. Va en el historial, como el audio.
 */
export interface VideoClip {
  /** Dónde empieza el trozo, en segundos del archivo. */
  start: number;
  /** Lo que dura el trozo, en segundos. */
  length: number;
  /** Volumen, de 0 a 1. */
  volume: number;
}

/**
 * El audio del documento: un trozo de un archivo que suena al exportarlo como
 * video, mezclado con el sonido del video si lo tiene. Va en el historial: en
 * una foto o un lienzo, en el del dibujo, y en un video, en el suyo. Los
 * límites del trozo y sus fundidos están en `audioClip.ts`.
 */
export interface AudioClip {
  /** El archivo original: se lee por partes, sin cargarlo entero en memoria. */
  file: File;
  /** El título de sus metadatos o, si no tiene, el nombre del archivo. */
  title: string;
  /** El artista, si los metadatos lo traen. */
  artist: string | null;
  /** La carátula, si los metadatos la traen. */
  cover: Blob | null;
  /** Lo que dura el archivo, en segundos. */
  duration: number;
  /** Dónde empieza el trozo, en segundos del archivo. */
  start: number;
  /** Lo que dura el trozo, en segundos. */
  length: number;
  /**
   * En un video, cuándo empieza a sonar, en segundos desde el principio de su
   * trozo, como en el MP4: recortar ese principio no cambia la canción. En una
   * foto o un lienzo suena desde el principio, y es 0.
   */
  startsAt: number;
  /** Volumen, de 0 a 1. */
  volume: number;
  /**
   * La energía del sonido en cada medio segundo del archivo (`PEAK_SECONDS`),
   * de 0 a 1: la onda del panel y la de la tarjeta. Es null hasta que se
   * termina de leer el archivo (`addAudioWaveform`).
   */
  peaks: Float32Array | null;
  /**
   * Lo que suenan los graves, los medios y los agudos en cada momento del
   * archivo (ver `createBandMeter`): lo que mueve las barras de la Píldora.
   * Llega a la vez que `peaks`.
   */
  bandLevels: Uint8Array | null;
}

/**
 * El fondo abierto desde un archivo: una foto o un video (todo null en un
 * lienzo en blanco). Un video no tiene `source` ni `preview`: va en `video`.
 */
export interface Photo {
  /** Imagen a resolución completa: es la que se usa al exportar. */
  source: HTMLImageElement | HTMLCanvasElement | null;
  /** Copia con el tamaño del documento: es la que se muestra en el lienzo. */
  preview: HTMLCanvasElement | null;
  /** Tipo MIME con el que se exporta (el del archivo original). */
  mimeType: string | null;
  /** Nombre del archivo original, sin extensión (para sugerir al exportar). */
  fileName: string | null;
  /**
   * El archivo de la foto: al recuperar un dibujo guardado se vuelve a abrir
   * de él. El de un video va en `video`.
   */
  file: File | null;
  /** El video, si el fondo es un video. */
  video: VideoSource | null;
}

// ---------------------------------------------------------------- capa de color

export type GradientType = "linear" | "radial" | "conic";

/**
 * Forma del degradado radial, como en CSS (`farthest-corner`): un óvalo con
 * las proporciones del documento o un círculo, los dos hasta la esquina más
 * lejana del centro.
 */
export type RadialShape = "ellipse" | "circle";

/** Parada de color de un degradado. */
export interface ColorStop {
  id: string;
  color: Rgba;
  /** Posición a lo largo del degradado, de 0 a 1. */
  offset: number;
}

/** Degradado con la misma geometría que en CSS. */
export interface Gradient {
  type: GradientType;
  stops: ColorStop[];
  /**
   * Ángulo en grados, como en CSS: 0 = hacia arriba, en sentido horario
   * (lineal: dirección; cónico: dónde empieza).
   */
  angle: number;
  /** Centro del radial y del cónico, en proporción del documento (0–1). */
  center: Point;
  /**
   * Forma del radial en el fondo; sin ella, óvalo. El texto no la usa: su
   * radial siempre es un círculo (Konva no deforma el degradado).
   */
  radialShape?: RadialShape;
  /**
   * Solo el cónico del fondo: cuántas veces se repiten los colores en la
   * vuelta, de 1 a 12 (sin él, 1).
   */
  repetitions?: number;
  /** Solo el cónico del fondo: cada color, sin mezclarse, en su porción (como un gráfico de tarta). */
  hasHardEdges?: boolean;
  /** Solo el cónico del fondo: media vuelta con los colores y la otra media al revés, sin corte. */
  isMirrored?: boolean;
  /**
   * Solo el fondo: el id del preset del que salió, para que «Restablecer»
   * vuelva a él aunque se hayan cambiado sus colores o su forma.
   */
  presetId?: string;
}

/**
 * Mancha de un degradado de manchas: un círculo de color que se desvanece
 * hacia fuera, sin borde.
 */
export interface MeshBlob {
  id: string;
  /** Su transparencia no cuenta: la da `intensity`. */
  color: Rgba;
  /** Centro en proporción del documento (0–1). */
  center: Point;
  /**
   * Radio donde la mancha queda a la mitad de su intensidad, en proporción
   * del lado mayor del documento (así siempre es un círculo).
   */
  size: number;
  /** Opacidad en el centro, de 0 a 1. */
  intensity: number;
  /** Con el degradado animado: lo rápido que gira esta mancha, de 0 a 1. */
  speed: number;
  /** Con el degradado animado: cuánto se aleja esta mancha de su centro, de 0 a 1. */
  travel: number;
}

/**
 * El movimiento de todas las manchas. Velocidad y recorrido multiplican los
 * de cada mancha. Se guardan aunque esté quieto: al volver a animarlo, siguen.
 */
export interface MeshMotion {
  isAnimated: boolean;
  /** De 0 a 1. */
  speed: number;
  /** De 0 a 1. */
  travel: number;
}

/** Un color base y, encima, manchas de color que se mezclan entre sí. */
export interface MeshGradient {
  base: Rgba;
  /** De 1 a 7, de abajo arriba. */
  blobs: MeshBlob[];
  /** Difuminado del borde de todas las manchas: de 0 (definido) a 1. */
  blur: number;
  /** Cantidad de grano, de 0 a 1. */
  grain: number;
  motion: MeshMotion;
  /**
   * El id del preset del que salió, para que «Restablecer» vuelva a él aunque
   * se hayan cambiado sus manchas (sin él, al primer preset).
   */
  presetId?: string;
}

// ---------------------------------------------------------------- filtros de foto

/**
 * Los ajustes de cada filtro de foto (ver editor/engine/filters). Los números
 * de 0 a 1 son proporciones, que el panel muestra en %; `colorLevels`, el
 * número de tonos que se ve. Burbujas, Luces difusas, Lluvia y Nubes tienen
 * sus propias medidas.
 */
export interface PhotoFilterSettings {
  drawing: { inkWidth: number; colorLevels: number; detail: number };
  pencil: { graphite: number; hatchSpacing: number; color: number };
  retro: {
    pixelSize: number;
    colorLevels: number;
    hasDither: boolean;
    hasGrid: boolean;
  };
  tv: { interference: number; curvature: number; isBlackAndWhite: boolean };
  stainedGlass: { glassSize: number; leadWidth: number; flicker: number };
  fisheye: { curvature: number; vignette: number; aberration: number };
  wet: {
    waveStrength: number;
    highlights: number;
    hasDrops: boolean;
    isCold: boolean;
  };
  bubbles: {
    /** Cuántas burbujas hay. */
    count: number;
    /** Por cuánto se multiplica el tamaño de todas (de 1 a 3). */
    size: number;
    /** La velocidad de todas: 1 = la de partida (el panel la muestra en %). */
    speed: number;
    /**
     * Lo rápido que se balancean de lado a lado, sobre `speed`: 1 = lo de
     * partida, 0 = suben rectas.
     */
    swaySpeed: number;
    /** Si unas suben y otras caen; si no, todas suben. */
    canFall: boolean;
  };
  bokeh: {
    /**
     * Cuántas luces hay, de 0 a 1. Con 1 tienen luz las celdas de
     * `BOKEH_MAX_CELL_SHARE` (ver `shaderParams.ts`).
     */
    density: number;
    /** Por cuánto se multiplica el tamaño de todas (de 0,5 a 2). */
    size: number;
    /**
     * Lo rápido que se apagan y vuelven a encenderse: 1 = la de partida (el
     * panel la muestra en %).
     */
    glowSpeed: number;
    /** De 0 (borde nítido) a 1 (borde muy difuminado). */
    blur: number;
    /** Cuánto se oscurece la foto bajo las luces: 0 = nada, 1 = negra. */
    darkening: number;
    /** Los colores de las luces: cada una sale de uno de los cuatro, al azar. */
    colors: BokehColors;
  };
  rain: {
    /** Cuánta lluvia, de 0 a 1: de llovizna a tormenta. */
    density: number;
    /** La velocidad de las gotas: 1 = la de partida (el panel la muestra en %). */
    speed: number;
    /**
     * Hacia dónde cae: de -1 (45° hacia la izquierda) a 1 (45° hacia la
     * derecha); 0 = recta.
     */
    wind: number;
    /** Cuánto se oscurece la foto: 0 = nada, 1 = negra. */
    darkening: number;
    /** Si de vez en cuando un relámpago ilumina la foto. */
    hasLightning: boolean;
  };
  clouds: {
    /** Cuántas nubes, de 0 a 1: de unas pocas sueltas a casi cubierto. */
    density: number;
    /** Lo rápido que pasan y cambian de forma: 1 = la de partida (el panel la muestra en %). */
    speed: number;
    /**
     * Hacia dónde van y con qué fuerza: de -1 (a la izquierda) a 1 (a la
     * derecha); con 0 no avanzan, solo cambian de forma.
     */
    wind: number;
    /** De 0 (nubes blancas) a 1 (grises oscuras, de tormenta). */
    storm: number;
    /** Por qué parte de la foto pasan. */
    position: CloudPosition;
  };
}

/** Por dónde pasan las nubes: por arriba, por abajo o por los dos lados. */
export type CloudPosition = "top" | "bottom" | "both";

/** Los cuatro colores de «Luces difusas» (ver `BOKEH_COLOR_COUNT`). */
export type BokehColors = readonly [Rgba, Rgba, Rgba, Rgba];

export type PhotoFilterId = keyof PhotoFilterSettings;

/** Un filtro aplicado a la foto, con sus ajustes. */
export type PhotoFilter = {
  [Id in PhotoFilterId]: {
    id: Id;
    settings: PhotoFilterSettings[Id];
    /**
     * Solo en los filtros animados: el segundo en que se pausó (se ve y se
     * exporta ese fotograma). null = se mueve.
     */
    pausedAt: number | null;
  };
}[PhotoFilterId];

/** Lo que pinta la capa: un color, un degradado o la foto con un filtro. */
export type Fill =
  | { kind: "color"; color: Rgba }
  | { kind: "gradient"; gradient: Gradient }
  | { kind: "mesh"; mesh: MeshGradient }
  /** Solo con una foto de fondo: la capa es la foto filtrada. */
  | { kind: "filter"; filter: PhotoFilter };

export type BackdropBlend =
  "source-over" | "multiply" | "screen" | "overlay" | "soft-light" | "color";

/**
 * Capa de color o degradado. Sin foto es el fondo del lienzo; con foto va
 * encima como un filtro (con su opacidad y modo de fusión), sin reemplazarla.
 * Con una foto puede ser también la propia foto con un filtro de foto: con
 * opacidad, se mezcla con la original.
 */
export interface Backdrop {
  fill: Fill | null;
  opacity: number;
  blend: BackdropBlend;
}
