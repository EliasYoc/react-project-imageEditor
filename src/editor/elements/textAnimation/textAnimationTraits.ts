import { spring } from "../../../lib/canvasToast/toastFrames";
import { createRandom } from "../../engine/brushes/random";
import type { TextAnimationId, TextAnimationUnit } from "../../model/types";

/** Cada cuánto se enciende o se apaga el cursor de Máquina de escribir. */
export const CURSOR_BLINK_SECONDS = 0.28;

/** Cómo se ve una pieza a medio llegar. Lo que falta está ya como al final. */
export interface PiecePose {
  /** Lo que está apartada de su sitio, en tamaños de letra. */
  x?: number;
  y?: number;
  scaleX?: number;
  scaleY?: number;
  /** En grados. */
  rotation?: number;
  opacity?: number;
  /** Lo desenfocada que está, de 0 a 1. */
  blur?: number;
  /** Se deforma apoyada en la línea, en vez de desde su centro. */
  isOnBaseline?: boolean;
  /** Hasta dónde se ve por debajo de su línea, en tamaños de letra. */
  visibleBelow?: number;
}

export interface TextAnimationTraits {
  /** Por dónde entra si el usuario no lo cambia. */
  unit: TextAnimationUnit;
  /** Cada cuántos segundos sale una pieza (una letra, una palabra o una línea). */
  gapSeconds: number;
  /** Lo que tarda cada pieza en llegar a su sitio. */
  pieceSeconds: number;
  /** Lo que sigue moviéndose algo cuando ya llegaron todas. */
  tailSeconds?: number;
  /** Lo que se sale del texto una pieza que llega, en tamaños de letra. */
  reach: number;
  /** Cómo está la pieza `index` cuando va por `progress` (de 0 a 1) de su camino. */
  pose: (progress: number, index: number) => PiecePose;
  /** Se escribe como a mano: sin un ritmo fijo y con un cursor. */
  isTyped?: boolean;
  /** Mientras llega, cada letra es un signo al azar. */
  isScrambled?: boolean;
  /** Al caer cada pieza, tiembla todo el texto. */
  shakes?: boolean;
  /** La opacidad con la que se ve lo que aún no ha entrado (si no, no se ve). */
  waitingOpacity?: number;
  /** Lo que desenfoca `blur` al máximo (su sigma), en tamaños de letra. */
  blurSigma?: number;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Aparece en lo que tarda `progress` en llegar a `1 / speed`. */
const fadeIn = (progress: number, speed: number) =>
  Math.min(1, progress * speed);

const easeOut = (progress: number) => 1 - (1 - progress) ** 3;

/** Arranca y frena con suavidad. */
const smoothStep = (value: number) => {
  const progress = clamp01(value);
  return progress * progress * (3 - 2 * progress);
};

/** Cae y rebota tres veces, cada vez menos. */
const bounce = (progress: number) => {
  const strength = 7.5625;
  const [start, floor] =
    progress < 1 / 2.75
      ? [0, 0]
      : progress < 2 / 2.75
        ? [1.5 / 2.75, 0.75]
        : progress < 2.5 / 2.75
          ? [2.25 / 2.75, 0.9375]
          : [2.625 / 2.75, 0.984375];
  return strength * (progress - start) ** 2 + floor;
};

/** Los números al azar de una pieza: siempre los mismos, en pantalla y al exportar. */
const randomOf = (index: number) => createRandom(index * 7919 + 1);

const popPose = (progress: number, index: number): PiecePose => {
  const scale = spring(progress, 7, 11);
  return {
    scaleX: scale,
    scaleY: scale,
    // Una hacia cada lado.
    rotation: (index % 2 ? 7 : -7) * (1 - progress) ** 3,
    opacity: fadeIn(progress, 9),
  };
};

/** Qué parte del salto lleva cuando está arriba del todo y cuando toca la línea. */
const JUMP_TOP = 0.42;
const JUMP_LANDING = 0.7;
const JUMP_TILT = -13;

const jumpPose = (progress: number): PiecePose => {
  if (progress < JUMP_TOP) {
    const rise = Math.sin((progress / JUMP_TOP) * (Math.PI / 2));
    return {
      y: 1.5 - 2.05 * rise,
      rotation: JUMP_TILT,
      scaleY: 1 + 0.12 * (1 - rise),
      opacity: fadeIn(progress, 8),
    };
  }
  if (progress < JUMP_LANDING) {
    const left = 1 - ((progress - JUMP_TOP) / (JUMP_LANDING - JUMP_TOP)) ** 2;
    return { y: -0.55 * left, rotation: JUMP_TILT * left };
  }
  // Al caer se aplasta un poco y se recupera.
  const settle = (progress - JUMP_LANDING) / (1 - JUMP_LANDING);
  const squash = Math.sin(settle * Math.PI) * (1 - 0.4 * settle);
  return {
    scaleX: 1 + 0.13 * squash,
    scaleY: 1 - 0.26 * squash,
    isOnBaseline: true,
  };
};

const softPose = (progress: number): PiecePose => {
  const arrived = easeOut(progress);
  return { y: 0.5 * (1 - arrived), opacity: arrived };
};

/** Sube desde detrás de su línea, que la tapa. */
const revealPose = (progress: number): PiecePose => ({
  y: 1.35 * (1 - progress) ** 4,
  // Casi en su sitio se destapa del todo: su sombra no aparece de golpe.
  visibleBelow: 0.3 + 0.4 * smoothStep(2 * progress - 1),
});

const wavePose = (progress: number): PiecePose => ({
  y:
    0.95 * Math.exp(-4.5 * progress) * Math.cos(10 * progress) * (1 - progress),
  opacity: fadeIn(progress, 7),
});

const dropPose = (progress: number, index: number): PiecePose => ({
  y: -3.2 * (1 - bounce(progress)),
  rotation: (randomOf(index)() - 0.5) * 80 * (1 - smoothStep(progress / 0.55)),
  opacity: fadeIn(progress, 7),
});

const impactPose = (progress: number): PiecePose => {
  const scale = 1 + 1.9 * (1 - smoothStep(progress / 0.55)) ** 1.5;
  return { scaleX: scale, scaleY: scale, opacity: fadeIn(progress, 3.5) };
};

const focusPose = (progress: number): PiecePose => {
  const scale = 1 + 0.22 * (1 - easeOut(progress));
  return {
    scaleX: scale,
    scaleY: scale,
    blur: 1 - smoothStep(progress),
    opacity: fadeIn(progress, 3),
  };
};

/** Viene de cualquier lado, a entre 2 y 5 letras de su sitio. */
const gatherPose = (progress: number, index: number): PiecePose => {
  const left = progress < 1 ? 2 ** (-10 * progress) : 0;
  const random = randomOf(index);
  const angle = random() * 2 * Math.PI;
  const distance = (2 + 3 * random()) * left;
  const scale = 1 - 0.5 * left;
  return {
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance,
    rotation: (random() - 0.5) * 260 * left,
    scaleX: scale,
    scaleY: scale,
    opacity: fadeIn(progress, 5),
  };
};

const karaokePose = (progress: number): PiecePose => {
  const scale = 1 + 0.14 * Math.sin(progress * Math.PI);
  return { scaleX: scale, scaleY: scale, opacity: fadeIn(progress, 3.5) };
};

export const TEXT_ANIMATION_TRAITS: Record<
  TextAnimationId,
  TextAnimationTraits
> = {
  typewriter: {
    unit: "letter",
    gapSeconds: 0.03,
    // Cada letra aparece de golpe.
    pieceSeconds: 0,
    // Al terminar, el cursor parpadea dos veces.
    tailSeconds: 4 * CURSOR_BLINK_SECONDS,
    reach: 0,
    pose: () => ({}),
    isTyped: true,
  },
  pop: {
    unit: "word",
    gapSeconds: 0.15,
    pieceSeconds: 0.55,
    reach: 0.5,
    pose: popPose,
  },
  jump: {
    unit: "word",
    gapSeconds: 0.15,
    pieceSeconds: 0.78,
    reach: 1.5,
    pose: jumpPose,
  },
  soft: {
    unit: "word",
    gapSeconds: 0.09,
    pieceSeconds: 0.7,
    reach: 0.5,
    pose: softPose,
  },
  reveal: {
    unit: "word",
    gapSeconds: 0.08,
    pieceSeconds: 0.65,
    reach: 0,
    pose: revealPose,
  },
  wave: {
    unit: "letter",
    gapSeconds: 0.035,
    pieceSeconds: 0.85,
    reach: 1,
    pose: wavePose,
  },
  drop: {
    unit: "letter",
    gapSeconds: 0.032,
    pieceSeconds: 0.85,
    reach: 3.2,
    pose: dropPose,
  },
  impact: {
    unit: "word",
    gapSeconds: 0.2,
    pieceSeconds: 0.42,
    // Lo que tarda en pararse el temblor de la última.
    tailSeconds: 0.3,
    // Más allá está aún casi transparente.
    reach: 2,
    pose: impactPose,
    shakes: true,
  },
  focus: {
    unit: "word",
    gapSeconds: 0.13,
    pieceSeconds: 0.85,
    reach: 0.5,
    pose: focusPose,
    blurSigma: 0.17,
  },
  gather: {
    unit: "letter",
    gapSeconds: 0.014,
    pieceSeconds: 1.1,
    // Más allá está aún casi transparente.
    reach: 3,
    pose: gatherPose,
  },
  decode: {
    unit: "letter",
    gapSeconds: 0.035,
    pieceSeconds: 0.42,
    reach: 0,
    pose: (progress) => ({ opacity: 0.45 + 0.45 * progress }),
    isScrambled: true,
  },
  karaoke: {
    unit: "word",
    gapSeconds: 0.27,
    pieceSeconds: 0.32,
    reach: 0.3,
    pose: karaokePose,
    waitingOpacity: 0.3,
  },
};

/** Lo que mueve el texto un golpe de Impacto a los `seconds` de caer, en tamaños de letra. */
export const shakeAfter = (seconds: number) => {
  // Antes del primero, o pasado un segundo, está quieto.
  if (seconds < 0 || seconds > 1) return { x: 0, y: 0 };
  const strength = Math.exp(-16 * seconds);
  return {
    x: 0.05 * strength * Math.sin(70 * seconds),
    y: 0.07 * strength * Math.cos(60 * seconds),
  };
};

const SCRAMBLED_SIGNS = [..."#%&$@?¡*+=/<>ABKXZ0379"];
/** Las veces que cambia de signo una letra mientras llega. */
const SCRAMBLES = 7;

/** El signo que se ve en el sitio de una letra que aún se está descifrando. */
export const scrambledSign = (
  progress: number,
  index: number,
  letter: number
) => {
  const turn = Math.floor(progress * SCRAMBLES);
  const random = createRandom(index * 7919 + letter * 31 + turn);
  return SCRAMBLED_SIGNS[Math.floor(random() * SCRAMBLED_SIGNS.length)];
};
