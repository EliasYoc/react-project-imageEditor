import { gestureDistance, pulledDistance, type Magnet } from "./magnet";

/**
 * Lleva un ángulo en grados al intervalo (-180, 180]: así un giro de 350°
 * es uno de -10°, y una animación hasta 0° va por el camino corto.
 */
export const normalizeDegrees = (degrees: number) => {
  const turned = ((degrees % 360) + 360) % 360;
  return turned > 180 ? turned - 360 : turned;
};

/**
 * El imán de los ángulos rectos (0°, 90°, 180° y 270°), en grados, al girar un
 * elemento con el asa del marco o con el pellizco. Con menos `hold`, agrandar
 * un elemento con dos dedos lo inclinaría sin querer.
 */
const ROTATION_MAGNET: Magnet = { hold: 5, reach: 15 };

/** El ángulo recto más cercano y cuánto se inclina el elemento respecto a él. */
const splitTilt = (degrees: number) => {
  const straight = Math.round(degrees / 90) * 90;
  return { straight, tilt: degrees - straight };
};

/**
 * El giro que toma un elemento cuando el gesto lo lleva a `degrees`: cerca de
 * un ángulo recto se queda en él, y alrededor se acerca o se suelta poco a
 * poco (ver `Magnet`). Normalizado.
 */
export const snapRotation = (degrees: number) => {
  const { straight, tilt } = splitTilt(degrees);
  const pulled = pulledDistance(Math.abs(tilt), ROTATION_MAGNET);
  return normalizeDegrees(straight + Math.sign(tilt) * pulled);
};

/**
 * Lo que hay que sumar al giro que pide el gesto, desde que empieza, para que
 * un elemento un poco inclinado no se enderece al agarrarlo.
 */
export const gripRotation = (degrees: number) => {
  const { tilt } = splitTilt(degrees);
  const distance = Math.abs(tilt);
  return (
    Math.sign(tilt) * (gestureDistance(distance, ROTATION_MAGNET) - distance)
  );
};
