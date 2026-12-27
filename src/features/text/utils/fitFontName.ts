/** Tamaño normal del nombre en el botón «Fuente» (`--font-size-sm`). */
export const FONT_NAME_SIZE = 14;
/** Encogido hasta aquí, mejor en una línea que partido en dos. */
const ONE_LINE_MIN_SIZE = 12;
/** En dos líneas, lo más grande que cabe en el alto del botón. */
const TWO_LINES_SIZE = 13;
/** Más pequeño no se lee. */
const MIN_SIZE = 10;

export interface FontNameFit {
  fontSize: number;
  /** No cabe ni así: hay que cortarlo en la segunda línea, con «…». */
  isCut: boolean;
}

/** Hacia abajo: medio píxel de más partiría el nombre en otra línea. */
const floorToHalf = (size: number) => Math.floor(size * 2) / 2;

/**
 * Tamaño de letra para que el nombre de una fuente se vea entero en un ancho
 * `room`: el normal si cabe; si no, un poco más pequeño en una línea; y si
 * tampoco, el más grande entre seguir en una o partirlo en dos. Nunca más de
 * dos líneas: es lo que cabe en el botón. `widthOf` mide un texto al tamaño
 * normal.
 */
export const fitFontName = (
  name: string,
  room: number,
  widthOf: (text: string) => number
): FontNameFit => {
  const sizeToFit = (width: number) => (FONT_NAME_SIZE * room) / width;
  const oneLine = sizeToFit(widthOf(name));
  if (oneLine >= ONE_LINE_MIN_SIZE) {
    const fontSize = Math.min(FONT_NAME_SIZE, floorToHalf(oneLine));
    return { fontSize, isCut: false };
  }

  const words = name.split(" ");
  // Cada sitio donde se puede partir; cuenta la más ancha de las dos líneas.
  const twoLines = words.slice(1).map((_, index) => {
    const first = words.slice(0, index + 1).join(" ");
    const second = words.slice(index + 1).join(" ");
    return sizeToFit(Math.max(widthOf(first), widthOf(second)));
  });
  const best = Math.max(
    oneLine,
    Math.min(TWO_LINES_SIZE, Math.max(0, ...twoLines))
  );
  return {
    fontSize: Math.max(MIN_SIZE, floorToHalf(best)),
    isCut: best < MIN_SIZE,
  };
};
