export type ChangeKind = "new" | "improvement" | "fix";

export interface ReleaseNote {
  /**
   * AAAA-MM-DD: el día en que se publicó (`dev` pasa a `main`), no el día en
   * que se programó. Todo lo de una misma publicación va en la misma entrada.
   */
  date: string;
  changes: readonly { kind: ChangeKind; text: string }[];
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

/**
 * Las novedades, de la más reciente a la más antigua. Se escriben para quien
 * usa la app: qué gana y dónde está (con los nombres que se ven en la
 * interfaz), no qué cambió en el código. Los refactors, los tests y
 * lo que no se nota no se cuentan. Para avisar de una en el inicio, ver
 * `ANNOUNCEMENT`.
 */
export const RELEASE_NOTES: readonly ReleaseNote[] = [
  {
    date: "2026-12-28",
    changes: [
      {
        kind: "new",
        text: "Ahora las letras de un texto pueden brillar, arder o deshacerse: hay doce filtros animados. Selecciona el texto, pulsa «Filtros» y desliza la fila.",
      },
      {
        kind: "new",
        text: "Los textos ahora pueden entrar con una animación: máquina de escribir, salto, ola y nueve más. Selecciona el texto, pulsa «Animación» y desliza la fila; la velocidad y lo demás se cambian en «Fuente y estilo».",
      },
      {
        kind: "new",
        text: "Los textos tienen un botón «Diseño»: solo letras, con caja o con los colores al revés. Elige un «Color principal» y el otro se pone a juego solo. Los dos están en la barra del texto.",
      },
      {
        kind: "new",
        text: "Ahora puedes ponerles marco a tus fotos: Polaroid, cuadro, tendedero y nueve más. Escribe un título y muestra la fecha en que se tomó. Está en + (Insertar) → Marco.",
      },
      {
        kind: "new",
        text: "La caja de fondo de un texto ahora puede desenfocar lo que tiene detrás, como un vidrio esmerilado. Selecciona el texto y pulsa «Fondo desenfocado»; la intensidad está en «Fuente y estilo».",
      },
      {
        kind: "improvement",
        text: "El menú + (Insertar) ahora muestra cada opción con su propio sticker. Con el botón de la paleta eliges entre cuatro diseños: Mosaico, Cómic, Recortes y Plastilina.",
      },
    ],
  },
  {
    date: "2026-12-26",
    changes: [
      {
        kind: "new",
        text: "Tu dibujo se guarda solo en este dispositivo. Si recargas la página o sales de la app, pulsa «Seguir editando» en el inicio y continúa donde lo dejaste.",
      },
    ],
  },
  {
    date: "2026-12-21",
    changes: [
      {
        kind: "new",
        text: "El editor estrena nombre y dirección: ahora se llama Lienzi y está en lienzi.com.",
      },
      {
        kind: "new",
        text: "Ahora puedes ponerle música a tus fotos y lienzos: elige un trozo de 15 a 60 segundos y expórtalo como video. Está en + (Insertar) → Audio.",
      },
      {
        kind: "new",
        text: "Pon una tarjeta con la canción en tu foto o lienzo: seis estilos, algunos con movimiento, en siete colores, en claro u oscuro. Está en el panel Audio, en Tarjeta en el lienzo; tócala para cambiar de estilo.",
      },
      {
        kind: "new",
        text: "Añade notificaciones animadas a tu foto, lienzo o video: aparecen, se quedan el tiempo que elijas y se van, y pueden empezar cargando. Están en + (Insertar) → Notificación.",
      },
      {
        kind: "new",
        text: "Pon el clima en tu foto, lienzo o video: escribe la temperatura, elige °C o °F y uno de los 8 diseños, quieto o con movimiento. Está en + (Insertar) → Clima.",
      },
      {
        kind: "new",
        text: "Pon la hora o la fecha en tu foto, lienzo o video, con 8 diseños cada una: reloj de agujas, neón, calendario, sello y más. Puedes cambiarlas a mano o volver a la de ahora. Están en + (Insertar) → Hora y Fecha.",
      },
      {
        kind: "new",
        text: "Grafito, un lápiz con el grano de un papel de dibujo de verdad: claro y en motas si aprietas poco, y casi sólido si aprietas mucho. En Dibujar, toca el pincel y elige Realistas → Grafito.",
      },
      {
        kind: "new",
        text: "Acuarela, un pincel de pintura transparente: deja manchas de borde irregular y más oscuro, y se oscurece donde se cruzan los trazos. En Dibujar, toca el pincel y elige Realistas → Acuarela.",
      },
      {
        kind: "new",
        text: "Acuarela húmeda, para líneas y contornos de acuarela: su borde es nítido, con una línea fina más oscura, como la pintura al secarse. En Dibujar, toca el pincel y elige Realistas → Acuarela húmeda.",
      },
      {
        kind: "new",
        text: "Mezclar con agua, un pincel que no pinta: arrastra y funde los colores que ya has pintado, como un pincel mojado sobre la acuarela. En Dibujar, toca el pincel y elige Realistas → Mezclar con agua.",
      },
      {
        kind: "improvement",
        text: "Los pinceles básicos pintan mejor: bordes lisos, un Spray que parece un aerosol, y Lápiz y Tiza con el grano del papel. En Dibujar, toca el pincel y elige Básicos.",
      },
      {
        kind: "improvement",
        text: "Con el Spray y el Aerógrafo, mantén pulsado y seguirá saliendo pintura.",
      },
      {
        kind: "improvement",
        text: "Al mover la barra del tamaño, un círculo en el lienzo enseña lo que mide el pincel. En sus ajustes, «Restablecer» lo deja como al principio.",
      },
      {
        kind: "fix",
        text: "La Pluma ya no sale siempre fina en el móvil, y un toque deja un punto.",
      },
    ],
  },
  {
    date: "2026-12-17",
    changes: [
      {
        kind: "new",
        text: "Novedades: aquí puedes ver qué cambia en cada actualización. Se abre desde el final del inicio y desde el menú ⋮ del editor.",
      },
    ],
  },
  {
    date: "2026-12-16",
    changes: [
      {
        kind: "new",
        text: "Contorno para los textos, para que se lean mejor sobre una foto. Selecciona un texto y pulsa «Contorno» en la barra de abajo. Su color y su grosor se cambian en «Fuente y estilo».",
      },
      {
        kind: "improvement",
        text: "Al editar un degradado, la barra de colores muestra con cuadros las partes transparentes, por donde se ve lo que hay detrás. Está en Fondo → Degradado y en el degradado de los textos.",
      },
      {
        kind: "improvement",
        text: "Los stickers animados que insertas con el botón + se mueven con más fluidez, sobre todo si hay varios. En el móvil, además, los videos con stickers se exportan antes.",
      },
      {
        kind: "fix",
        text: "Al abrir un video con «Agregar video», en el inicio, ya no sale el error «No se pudo abrir el video» si tarda en cargar.",
      },
      {
        kind: "fix",
        text: "Si añades un texto o una imagen con el lienzo ampliado, sale a un tamaño normal en vez de ocupar toda la pantalla.",
      },
      {
        kind: "fix",
        text: "Al girar un texto, una imagen o un sticker con dos dedos, se endereza solo cuando casi está recto.",
      },
    ],
  },
  {
    date: "2026-12-12",
    changes: [
      {
        kind: "new",
        text: "El texto se pone solo en blanco o negro según el color de su caja de fondo, para que siempre se lea. Si prefieres otro color, está en «Fuente y estilo» → «Color propio».",
      },
      {
        kind: "new",
        text: "Filtros para tus fotos, como Dibujo, Lápiz, Retro o Mojado. Abre una foto y entra en Fondo → Filtros.",
      },
      {
        kind: "new",
        text: "Filtros con movimiento: Burbujas, Luces difusas, Lluvia y Nubes. Están en Fondo → Filtros, y la foto se puede exportar como video.",
      },
      {
        kind: "new",
        text: "Fondo líquido: las cajas de dos textos se funden al acercarlos, como dos gotas. Selecciona cada texto y pulsa el icono de gotas que sale junto a él.",
      },
      {
        kind: "new",
        text: "En un texto de varias líneas, la caja de fondo se ajusta al ancho de cada línea. Sus esquinas y su margen se cambian en «Fuente y estilo» → «Caja de fondo».",
      },
      {
        kind: "new",
        text: "Videos más largos con «Agregar video», en el inicio: hasta 20 minutos en ordenador y 10 en el móvil. Algunos navegadores solo permiten 2.",
      },
      {
        kind: "new",
        text: "Manchas: un fondo de colores que se mezclan entre sí, quieto o en movimiento. Está en Fondo → Degradado → Manchas.",
      },
    ],
  },
];
