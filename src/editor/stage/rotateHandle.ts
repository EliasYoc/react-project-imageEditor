import type { Box } from "konva/lib/shapes/Transformer";
import { snapRotation } from "../elements/angles";

const toDegrees = (radians: number) => (radians * 180) / Math.PI;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** El marco girado `angle` radianes más, alrededor de su centro. */
const turnBox = (box: Box, angle: number): Box => {
  const rotation = box.rotation + angle;
  /** Del centro a la esquina de arriba a la izquierda, con ese giro. */
  const cornerAt = (turn: number) => ({
    x: (box.height * Math.sin(turn) - box.width * Math.cos(turn)) / 2,
    y: (-box.width * Math.sin(turn) - box.height * Math.cos(turn)) / 2,
  });
  const before = cornerAt(box.rotation);
  const after = cornerAt(rotation);
  return {
    ...box,
    x: box.x - before.x + after.x,
    y: box.y - before.y + after.y,
    rotation,
  };
};

/** Con Mayús, el asa de Konva gira de 15 en 15 grados. */
const SHIFT_STEP = 15;

const isShiftStep = (degrees: number) => {
  const steps = degrees / SHIFT_STEP;
  return Math.abs(steps - Math.round(steps)) < 1e-6;
};

/**
 * El marco con el asa de girar donde la deja el puntero (`newBox`), atraído
 * hacia los ángulos rectos. Va en el `boundBoxFunc` del Transformer, en lugar
 * de su `rotationSnaps`, que encaja de golpe. `grip` sale de `gripRotation`.
 */
export const fitRotateHandle = (newBox: Box, grip: number): Box => {
  const degrees = toDegrees(newBox.rotation);
  if (isShiftStep(degrees)) return newBox;
  return turnBox(newBox, toRadians(snapRotation(degrees + grip) - degrees));
};
