/**
 * Lleva un ángulo en grados al intervalo (-180, 180]: así un giro de 350°
 * es uno de -10°, y una animación hasta 0° va por el camino corto.
 */
export const normalizeDegrees = (degrees: number) => {
  const turned = ((degrees % 360) + 360) % 360;
  return turned > 180 ? turned - 360 : turned;
};

/**
 * Ángulos a los que se ajusta un elemento al girarlo, con el asa del marco o
 * con el pellizco, para que sea fácil dejarlo recto en horizontal o vertical.
 */
export const ROTATION_SNAPS = [0, 90, 180, 270];

/** A cuántos grados o menos de uno de esos ángulos se ajusta (como Konva). */
export const ROTATION_SNAP_TOLERANCE = 5;

/**
 * Lleva el giro al ángulo de `ROTATION_SNAPS` más cercano si está a menos de
 * `ROTATION_SNAP_TOLERANCE` grados; si no, lo deja como está (normalizado).
 */
export const snapRotation = (degrees: number) => {
  const snap = ROTATION_SNAPS.find(
    (angle) =>
      Math.abs(normalizeDegrees(degrees - angle)) < ROTATION_SNAP_TOLERANCE
  );
  return normalizeDegrees(snap ?? degrees);
};
