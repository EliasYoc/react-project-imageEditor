/**
 * Un imán suave, que atrae hacia una línea o hacia un ángulo. A menos de
 * `hold`, lo que se mueve se queda en ella; de ahí a `reach`, la distancia
 * crece desde 0 hasta la real. Así no da saltos y se puede dejar a cualquier
 * distancia: con un imán de todo o nada, ninguna menor que su alcance era
 * posible.
 */
export interface Magnet {
  hold: number;
  reach: number;
}

/**
 * El de las guías del lienzo y la línea de Reproductor, en píxeles de pantalla.
 * Con más `hold` cuesta menos alinear, pero tarda más en soltarse de la línea;
 * con menos `reach`, al soltarse corre más para alcanzar al dedo.
 */
export const SCREEN_MAGNET: Magnet = { hold: 4, reach: 16 };

/** A qué distancia de la línea queda algo que el gesto lleva a `distance`. */
export const pulledDistance = (distance: number, { hold, reach }: Magnet) => {
  if (distance <= hold) return 0;
  if (distance >= reach) return distance;
  return ((distance - hold) * reach) / (reach - hold);
};

/** Más cerca que esto (respecto a `hold`), cuenta como que está en la línea. */
const ON_LINE_RATIO = 1 / 20;

/**
 * Lo contrario de `pulledDistance`: a qué distancia tiene que creer el gesto
 * que empieza, para que algo que descansa a `distance` no se mueva al
 * agarrarlo. Sin esto, el imán lo atraería otra vez cada vez que se agarra.
 */
export const gestureDistance = (distance: number, { hold, reach }: Magnet) => {
  if (distance < hold * ON_LINE_RATIO) return 0;
  if (distance >= reach) return distance;
  return hold + (distance * (reach - hold)) / reach;
};
