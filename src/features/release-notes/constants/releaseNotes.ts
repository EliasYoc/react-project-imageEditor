export type ChangeKind = "new" | "improvement" | "fix";

export interface ReleaseNote {
  /** AAAA-MM-DD, sin repetir: lo de un mismo día va en la misma entrada. */
  date: string;
  changes: readonly { kind: ChangeKind; text: string }[];
}

export const CHANGE_KIND_LABELS: Record<ChangeKind, string> = {
  new: "Nuevo",
  improvement: "Mejora",
  fix: "Corrección",
};

/**
 * Cuántas entradas se guardan: al añadir una, se quita la más antigua. Así la
 * lista no crece con los años (las quitadas quedan en el historial de git).
 */
export const MAX_RELEASE_NOTES = 10;

/**
 * Las novedades, de la más reciente a la más antigua. Se escriben para quien
 * usa la app: qué gana, no qué cambió en el código. Los refactors, los tests y
 * lo que no se nota no se cuentan. Para avisar de una en el inicio, ver
 * `ANNOUNCEMENT`.
 */
export const RELEASE_NOTES: readonly ReleaseNote[] = [
  {
    date: "2026-12-16",
    changes: [
      {
        kind: "new",
        text: "Contorno para los textos, con el color que quieras o con contraste automático.",
      },
      {
        kind: "improvement",
        text: "La barra del degradado muestra qué partes son transparentes.",
      },
      {
        kind: "fix",
        text: "Los videos que tardan en cargar ya no dan error al abrirse.",
      },
    ],
  },
  {
    date: "2026-12-15",
    changes: [
      {
        kind: "improvement",
        text: "Los stickers animados van más fluidos, también al exportar.",
      },
    ],
  },
  {
    date: "2026-12-14",
    changes: [
      {
        kind: "fix",
        text: "Con zoom, los textos y las imágenes nuevos ya no salen enormes.",
      },
      {
        kind: "fix",
        text: "Al girar con dos dedos, el elemento encaja en ángulos rectos.",
      },
    ],
  },
  {
    date: "2026-12-12",
    changes: [
      {
        kind: "new",
        text: "El texto se pone blanco o negro según su caja de fondo.",
      },
      {
        kind: "improvement",
        text: "Los ajustes de los filtros se eligen entre 5 niveles.",
      },
    ],
  },
  {
    date: "2026-12-11",
    changes: [
      {
        kind: "new",
        text: "Cuatro filtros con movimiento: Burbujas, Luces difusas, Lluvia y Nubes.",
      },
    ],
  },
  {
    date: "2026-12-10",
    changes: [
      {
        kind: "new",
        text: "Fondo líquido: las cajas de los textos se funden al acercarse.",
      },
    ],
  },
  {
    date: "2026-12-09",
    changes: [
      {
        kind: "new",
        text: "La caja de fondo del texto se ajusta a cada línea.",
      },
    ],
  },
  {
    date: "2026-12-08",
    changes: [
      {
        kind: "new",
        text: "Videos más largos: hasta 20 minutos en ordenador y 10 en el móvil.",
      },
    ],
  },
  {
    date: "2026-12-05",
    changes: [
      { kind: "new", text: "Filtros para tus fotos, en Fondo → Filtros." },
    ],
  },
  {
    date: "2026-12-04",
    changes: [{ kind: "new", text: "Manchas: fondos de color que se mueven." }],
  },
];
