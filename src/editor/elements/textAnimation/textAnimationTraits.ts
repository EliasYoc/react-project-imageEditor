import { spring } from "../../../lib/canvasToast/toastFrames";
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
  /** Se deforma apoyada en la línea, en vez de desde su centro. */
  isOnBaseline?: boolean;
}

interface TextAnimationTraits {
  /** Por dónde entra si el usuario no lo cambia. */
  unit: TextAnimationUnit;
  /** Cada cuántos segundos sale una pieza (una letra, una palabra o una línea). */
  gapSeconds: number;
  /** Lo que tarda cada pieza en llegar a su sitio. */
  pieceSeconds: number;
  /** Lo que sigue moviéndose algo cuando ya llegaron todas (el cursor). */
  tailSeconds?: number;
  /** Se escribe como a mano: sin un ritmo fijo y con un cursor. */
  isTyped?: boolean;
  /** Cómo está la pieza `index` cuando va por `progress` (de 0 a 1) de su camino. */
  pose: (progress: number, index: number) => PiecePose;
}

const popPose = (progress: number, index: number): PiecePose => {
  const scale = spring(progress, 7, 11);
  return {
    scaleX: scale,
    scaleY: scale,
    // Una hacia cada lado.
    rotation: (index % 2 ? 7 : -7) * (1 - progress) ** 3,
    opacity: Math.min(1, progress * 9),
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
      opacity: Math.min(1, progress * 8),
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
    isTyped: true,
    pose: () => ({}),
  },
  pop: { unit: "word", gapSeconds: 0.15, pieceSeconds: 0.55, pose: popPose },
  jump: { unit: "word", gapSeconds: 0.15, pieceSeconds: 0.78, pose: jumpPose },
};
