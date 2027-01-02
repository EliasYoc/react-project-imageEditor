import {
  Bell,
  Brush,
  Calendar,
  Clock,
  CloudSun,
  Droplets,
  Film,
  Grid3x3,
  Layers,
  Megaphone,
  Music,
  Palette,
  Plus,
  RotateCcw,
  Settings,
  SquareSquare,
  Video,
  Volume2,
  type LucideIcon,
} from "lucide-react";
import { BRUSH_ICONS } from "../../drawing";
import {
  BoxBlurIcon,
  TEXT_DESIGN_OPTIONS,
  TextAnimationIcon,
  TextFiltersIcon,
  TextStrokeIcon,
} from "../../text";

export type ChangeKind = "new" | "improvement" | "fix";

/** Un control de la app: su nombre, con el icono que lleva en el editor. */
export interface NamedControl {
  icon: LucideIcon;
  name: string;
}

/** El texto de un cambio, en trozos: los controles que nombra van con icono. */
export type ChangeText = readonly (string | NamedControl)[];

export interface ReleaseNote {
  /**
   * AAAA-MM-DD: el día en que se publicó (`dev` pasa a `main`), no el día en
   * que se programó. Todo lo de una misma publicación va en la misma entrada.
   */
  date: string;
  changes: readonly { kind: ChangeKind; text: ChangeText }[];
}

export const CHANGE_KIND_LABELS: Record<ChangeKind, string> = {
  new: "Nuevo",
  improvement: "Mejora",
  fix: "Corrección",
};

/**
 * Cuántas entradas (publicaciones) se guardan: al añadir una, se quita la más
 * antigua. Así la lista no crece con los años (las quitadas quedan en el
 * historial de git).
 */
export const MAX_RELEASE_NOTES = 10;

// Los controles que se nombran en varias novedades.
const INSERT: NamedControl = { icon: Plus, name: "Insertar" };
const DRAW: NamedControl = { icon: Brush, name: "Dibujar" };
const BACKDROP: NamedControl = { icon: Layers, name: "Fondo" };
const TEXT_STYLE: NamedControl = { icon: Settings, name: "«Fuente y estilo»" };
const PLAYER: NamedControl = { icon: Film, name: "Reproductor" };
const AUDIO: NamedControl = { icon: Music, name: "Audio" };
const ADD_VIDEO: NamedControl = { icon: Video, name: "«Agregar video»" };

/**
 * Las novedades, de la más reciente a la más antigua. Se escriben para quien
 * usa la app: qué gana y dónde está (con los nombres que se ven en la
 * interfaz), no qué cambió en el código. Los refactors, los tests y
 * lo que no se nota no se cuentan. Un control con icono se nombra con él
 * (`NamedControl`), para reconocerlo en el editor. Para avisar de una en el inicio, ver
 * `ANNOUNCEMENT`.
 */
export const RELEASE_NOTES: readonly ReleaseNote[] = [
  {
    date: "2026-12-28",
    changes: [
      {
        kind: "new",
        text: [
          "Ahora las letras de un texto pueden brillar, arder o deshacerse: hay doce filtros animados. Selecciona el texto, pulsa ",
          { icon: TextFiltersIcon, name: "«Filtros»" },
          " y desliza la fila.",
        ],
      },
      {
        kind: "new",
        text: [
          "Los textos ahora pueden entrar con una animación: máquina de escribir, salto, ola y nueve más. Selecciona el texto, pulsa ",
          { icon: TextAnimationIcon, name: "«Animación»" },
          " y desliza la fila; la velocidad y lo demás se cambian en ",
          TEXT_STYLE,
          ".",
        ],
      },
      {
        kind: "new",
        text: [
          "Ahora puedes recortar tus videos y ajustar su volumen. En ",
          PLAYER,
          ", desliza las barras para ir a otro momento, pellízcalas para verlas de cerca y toca la del video para recortarlo con sus asas; el botón de encima cambia el ",
          { icon: Volume2, name: "volumen" },
          ".",
        ],
      },
      {
        kind: "new",
        text: [
          "Ahora puedes ponerle música a tus videos. Está en ",
          INSERT,
          " → ",
          AUDIO,
          "; en ",
          PLAYER,
          ", toca su barra para elegir cuándo suena y mantenla pulsada para elegir qué parte.",
        ],
      },
      {
        kind: "new",
        text: [
          "Los textos tienen un botón «Diseño»: ",
          { icon: TEXT_DESIGN_OPTIONS.textOnly.icon, name: "solo letras" },
          ", ",
          { icon: TEXT_DESIGN_OPTIONS.coloredBox.icon, name: "con caja" },
          " o ",
          {
            icon: TEXT_DESIGN_OPTIONS.coloredText.icon,
            name: "con los colores al revés",
          },
          ". Elige un «Color principal» y el otro se pone a juego solo. Los dos están en la barra del texto.",
        ],
      },
      {
        kind: "new",
        text: [
          "Ahora puedes ponerles marco a tus fotos: Polaroid, cuadro, tendedero y nueve más. Escribe un título y muestra la fecha en que se tomó. Está en ",
          INSERT,
          " → ",
          { icon: SquareSquare, name: "Marco" },
          ".",
        ],
      },
      {
        kind: "new",
        text: [
          "La caja de fondo de un texto ahora puede desenfocar lo que tiene detrás, como un vidrio esmerilado. Selecciona el texto y pulsa ",
          { icon: BoxBlurIcon, name: "«Fondo desenfocado»" },
          "; la intensidad está en ",
          TEXT_STYLE,
          ".",
        ],
      },
      {
        kind: "new",
        text: [
          "Una ",
          { icon: Grid3x3, name: "cuadrícula" },
          " te ayuda a colocar tus textos, fotos y stickers. Actívala en el menú … de abajo a la derecha y elige el tamaño de los cuadros. No sale en lo que exportas.",
        ],
      },
      {
        kind: "improvement",
        text: [
          "El menú ",
          INSERT,
          " ahora muestra cada opción con su propio sticker. Con el botón de la ",
          { icon: Palette, name: "paleta" },
          " eliges entre dos diseños: Mosaico y Recortes.",
        ],
      },
    ],
  },
  {
    date: "2026-12-26",
    changes: [
      {
        kind: "new",
        text: [
          "Tu dibujo se guarda solo en este dispositivo. Si recargas la página o sales de la app, pulsa «Seguir editando» en el inicio y continúa donde lo dejaste.",
        ],
      },
    ],
  },
  {
    date: "2026-12-21",
    changes: [
      {
        kind: "new",
        text: [
          "El editor estrena nombre y dirección: ahora se llama Lienzi y está en lienzi.com.",
        ],
      },
      {
        kind: "new",
        text: [
          "Ahora puedes ponerle música a tus fotos y lienzos: elige un trozo de 15 a 60 segundos y expórtalo como video. Está en ",
          INSERT,
          " → ",
          AUDIO,
          ".",
        ],
      },
      {
        kind: "new",
        text: [
          "Pon una tarjeta con la canción en tu foto o lienzo: seis estilos, algunos con movimiento, en siete colores, en claro u oscuro. Está en el panel ",
          AUDIO,
          ", en Tarjeta en el lienzo; tócala para cambiar de estilo.",
        ],
      },
      {
        kind: "new",
        text: [
          "Añade notificaciones animadas a tu foto, lienzo o video: aparecen, se quedan el tiempo que elijas y se van, y pueden empezar cargando. Están en ",
          INSERT,
          " → ",
          { icon: Bell, name: "Notificación" },
          ".",
        ],
      },
      {
        kind: "new",
        text: [
          "Pon el clima en tu foto, lienzo o video: escribe la temperatura, elige °C o °F y uno de los 8 diseños, quieto o con movimiento. Está en ",
          INSERT,
          " → ",
          { icon: CloudSun, name: "Clima" },
          ".",
        ],
      },
      {
        kind: "new",
        text: [
          "Pon la hora o la fecha en tu foto, lienzo o video, con 8 diseños cada una: reloj de agujas, neón, calendario, sello y más. Puedes cambiarlas a mano o volver a la de ahora. Están en ",
          INSERT,
          " → ",
          { icon: Clock, name: "Hora" },
          " y ",
          { icon: Calendar, name: "Fecha" },
          ".",
        ],
      },
      {
        kind: "new",
        text: [
          "Grafito, un lápiz con el grano de un papel de dibujo de verdad: claro y en motas si aprietas poco, y casi sólido si aprietas mucho. En ",
          DRAW,
          ", toca el pincel y elige Realistas → ",
          { icon: BRUSH_ICONS.graphite, name: "Grafito" },
          ".",
        ],
      },
      {
        kind: "new",
        text: [
          "Acuarela, un pincel de pintura transparente: deja manchas de borde irregular y más oscuro, y se oscurece donde se cruzan los trazos. En ",
          DRAW,
          ", toca el pincel y elige Realistas → ",
          { icon: BRUSH_ICONS.watercolor, name: "Acuarela" },
          ".",
        ],
      },
      {
        kind: "new",
        text: [
          "Acuarela húmeda, para líneas y contornos de acuarela: su borde es nítido, con una línea fina más oscura, como la pintura al secarse. En ",
          DRAW,
          ", toca el pincel y elige Realistas → ",
          { icon: BRUSH_ICONS.wetWatercolor, name: "Acuarela húmeda" },
          ".",
        ],
      },
      {
        kind: "new",
        text: [
          "Mezclar con agua, un pincel que no pinta: arrastra y funde los colores que ya has pintado, como un pincel mojado sobre la acuarela. En ",
          DRAW,
          ", toca el pincel y elige Realistas → ",
          { icon: BRUSH_ICONS.wetBlender, name: "Mezclar con agua" },
          ".",
        ],
      },
      {
        kind: "improvement",
        text: [
          "Los pinceles básicos pintan mejor: bordes lisos, un ",
          { icon: BRUSH_ICONS.spray, name: "Spray" },
          " que parece un aerosol, y ",
          { icon: BRUSH_ICONS.pencil, name: "Lápiz" },
          " y ",
          { icon: BRUSH_ICONS.chalk, name: "Tiza" },
          " con el grano del papel. En ",
          DRAW,
          ", toca el pincel y elige Básicos.",
        ],
      },
      {
        kind: "improvement",
        text: [
          "Con el ",
          { icon: BRUSH_ICONS.spray, name: "Spray" },
          " y el ",
          { icon: BRUSH_ICONS.airbrush, name: "Aerógrafo" },
          ", mantén pulsado y seguirá saliendo pintura.",
        ],
      },
      {
        kind: "improvement",
        text: [
          "Al mover la barra del tamaño, un círculo en el lienzo enseña lo que mide el pincel. En sus ajustes, ",
          { icon: RotateCcw, name: "«Restablecer»" },
          " lo deja como al principio.",
        ],
      },
      {
        kind: "fix",
        text: [
          "La ",
          { icon: BRUSH_ICONS.pen, name: "Pluma" },
          " ya no sale siempre fina en el móvil, y un toque deja un punto.",
        ],
      },
    ],
  },
  {
    date: "2026-12-17",
    changes: [
      {
        kind: "new",
        text: [
          { icon: Megaphone, name: "Novedades" },
          ": aquí puedes ver qué cambia en cada actualización. Se abre desde el final del inicio y desde el menú ⋮ del editor.",
        ],
      },
    ],
  },
  {
    date: "2026-12-16",
    changes: [
      {
        kind: "new",
        text: [
          "Contorno para los textos, para que se lean mejor sobre una foto. Selecciona un texto y pulsa ",
          { icon: TextStrokeIcon, name: "«Contorno»" },
          " en la barra de abajo. Su color y su grosor se cambian en ",
          TEXT_STYLE,
          ".",
        ],
      },
      {
        kind: "improvement",
        text: [
          "Al editar un degradado, la barra de colores muestra con cuadros las partes transparentes, por donde se ve lo que hay detrás. Está en ",
          BACKDROP,
          " → Degradado y en el degradado de los textos.",
        ],
      },
      {
        kind: "improvement",
        text: [
          "Los stickers animados que insertas con ",
          INSERT,
          " se mueven con más fluidez, sobre todo si hay varios. En el móvil, además, los videos con stickers se exportan antes.",
        ],
      },
      {
        kind: "fix",
        text: [
          "Al abrir un video con ",
          ADD_VIDEO,
          ", en el inicio, ya no sale el error «No se pudo abrir el video» si tarda en cargar.",
        ],
      },
      {
        kind: "fix",
        text: [
          "Si añades un texto o una imagen con el lienzo ampliado, sale a un tamaño normal en vez de ocupar toda la pantalla.",
        ],
      },
      {
        kind: "fix",
        text: [
          "Al girar un texto, una imagen o un sticker con dos dedos, se endereza solo cuando casi está recto.",
        ],
      },
    ],
  },
  {
    date: "2026-12-12",
    changes: [
      {
        kind: "new",
        text: [
          "El texto se pone solo en blanco o negro según el color de su caja de fondo, para que siempre se lea. Si prefieres otro color, está en ",
          TEXT_STYLE,
          " → «Color propio».",
        ],
      },
      {
        kind: "new",
        text: [
          "Filtros para tus fotos, como Dibujo, Lápiz, Retro o Mojado. Abre una foto y entra en ",
          BACKDROP,
          " → Filtros.",
        ],
      },
      {
        kind: "new",
        text: [
          "Filtros con movimiento: Burbujas, Luces difusas, Lluvia y Nubes. Están en ",
          BACKDROP,
          " → Filtros, y la foto se puede exportar como video.",
        ],
      },
      {
        kind: "new",
        text: [
          "Fondo líquido: las cajas de dos textos se funden al acercarlos, como dos gotas. Selecciona cada texto y pulsa el icono de ",
          { icon: Droplets, name: "gotas" },
          " que sale junto a él.",
        ],
      },
      {
        kind: "new",
        text: [
          "En un texto de varias líneas, la caja de fondo se ajusta al ancho de cada línea. Sus esquinas y su margen se cambian en ",
          TEXT_STYLE,
          " → «Caja de fondo».",
        ],
      },
      {
        kind: "new",
        text: [
          "Videos más largos con ",
          ADD_VIDEO,
          ", en el inicio: hasta 20 minutos en ordenador y 10 en el móvil. Algunos navegadores solo permiten 2.",
        ],
      },
      {
        kind: "new",
        text: [
          "Manchas: un fondo de colores que se mezclan entre sí, quieto o en movimiento. Está en ",
          BACKDROP,
          " → Degradado → Manchas.",
        ],
      },
    ],
  },
];
