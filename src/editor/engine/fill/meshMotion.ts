import type {
  MeshBlob,
  MeshGradient,
  MeshMotion,
  Point,
  Size,
} from "../../model/types";

/*
 * El movimiento sale del ejemplo `gradiente-animado.html`: cada mancha da
 * vueltas alrededor de su centro, en x con un seno y en y con un coseno algo
 * más lento (×0,8). Las dos frecuencias no encajan nunca, así que el camino
 * no se repite.
 */

/** Giro, en radianes por segundo, de una mancha con su velocidad al máximo. */
const MAX_BLOB_ANGULAR_SPEED = 0.3;

/** Distancia a su centro, en proporción del lado mayor, de una mancha con su recorrido al máximo. */
const MAX_BLOB_TRAVEL = 0.25;

/** El eje y gira más despacio que el x: el camino es una curva que no se cierra. */
const Y_SPEED_RATIO = 0.8;

/** Desfase extra del eje y, para que cada mancha empiece en otro punto de su curva. */
const Y_PHASE_RATIO = 1.3;

/**
 * Con la velocidad y el recorrido de todas a la mitad, cada mancha se mueve
 * con los suyos, como en el ejemplo. Al máximo, la velocidad es 4 veces la
 * del ejemplo (crece con el cuadrado: hay más control en las lentas) y el
 * recorrido, 2 veces.
 */
const MAX_SPEED_FACTOR = 4;
const MAX_TRAVEL_FACTOR = 2;

/**
 * Lo mínimo que dejan los sliders. Unas manchas animadas se exportan como un
 * video de 15 s o más: con todo al mínimo, en ese tiempo cada una se mueve más o
 * menos una séptima parte del lado mayor. Con menos, el video parecería una
 * imagen fija.
 */
export const MIN_BLOB_SPEED = 0.45;
export const MIN_OVERALL_SPEED = 0.5;
/** El de cada mancha y el de todas. */
export const MIN_TRAVEL = 0.4;

/**
 * El movimiento con el que empieza un degradado de manchas: quieto y, al
 * animarlo, algo más rápido que el ejemplo.
 */
export const STILL_MOTION: MeshMotion = {
  isAnimated: false,
  speed: 0.6,
  travel: 0.5,
};

/**
 * Velocidad y recorrido de cada mancha del ejemplo, en el orden de sus
 * manchas (velocidades de 0,09 a 0,17 rad/s y recorridos de 0,10 a 0,14),
 * más dos para llegar a 7. Una mancha nueva toma los de su posición. Las
 * que quedan por debajo del mínimo de los sliders suben a ese mínimo.
 */
const EXAMPLE_BLOB_MOTIONS: readonly Pick<MeshBlob, "speed" | "travel">[] = [
  { speed: 0.13, travel: 0.1 },
  { speed: 0.17, travel: 0.12 },
  { speed: 0.11, travel: 0.14 },
  { speed: 0.15, travel: 0.1 },
  { speed: 0.09, travel: 0.12 },
  { speed: 0.12, travel: 0.13 },
  { speed: 0.16, travel: 0.11 },
].map(({ speed, travel }) => ({
  speed: Math.max(MIN_BLOB_SPEED, speed / MAX_BLOB_ANGULAR_SPEED),
  travel: Math.max(MIN_TRAVEL, travel / MAX_BLOB_TRAVEL),
}));

/** Velocidad y recorrido iniciales de la mancha número `index` (desde 0). */
export const defaultBlobMotion = (index: number) =>
  EXAMPLE_BLOB_MOTIONS[index % EXAMPLE_BLOB_MOTIONS.length];

/**
 * Desfase de una mancha, entre 0 y 2π, sacado de su id (hash FNV-1a). No
 * depende de su posición en la lista: al quitar una mancha, las demás siguen
 * donde estaban.
 */
const phaseOf = (id: string) => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < id.length; index += 1) {
    hash = Math.imul(hash ^ id.charCodeAt(index), 0x01000193);
  }
  return ((hash >>> 0) / 2 ** 32) * 2 * Math.PI;
};

/**
 * Dónde está una mancha a los `seconds` segundos. El recorrido va en
 * proporción del lado mayor, así que en píxeles es igual de ancho que de
 * alto, sea cual sea la forma del documento.
 */
export const animatedCenter = (
  blob: MeshBlob,
  motion: MeshMotion,
  seconds: number,
  { width, height }: Size
): Point => {
  const angularSpeed =
    blob.speed * MAX_BLOB_ANGULAR_SPEED * MAX_SPEED_FACTOR * motion.speed ** 2;
  const travel =
    blob.travel * MAX_BLOB_TRAVEL * MAX_TRAVEL_FACTOR * motion.travel;
  const longSide = Math.max(width, height);
  const angle = seconds * angularSpeed;
  const phase = phaseOf(blob.id);
  return {
    x: blob.center.x + ((travel * longSide) / width) * Math.sin(angle + phase),
    y:
      blob.center.y +
      ((travel * longSide) / height) *
        Math.cos(angle * Y_SPEED_RATIO + phase * Y_PHASE_RATIO),
  };
};

/**
 * El degradado tal como se ve a los `seconds` segundos: con las manchas en
 * su sitio de ese momento. Si no está animado, el mismo.
 */
export const meshAtTime = (
  mesh: MeshGradient,
  seconds: number,
  size: Size
): MeshGradient =>
  mesh.motion.isAnimated
    ? {
        ...mesh,
        blobs: mesh.blobs.map((blob) => ({
          ...blob,
          center: animatedCenter(blob, mesh.motion, seconds, size),
        })),
      }
    : mesh;
