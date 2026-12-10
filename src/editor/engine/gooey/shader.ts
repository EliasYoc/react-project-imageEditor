import { MAX_GOOEY_BOXES } from "./gooeyGeometry";

/*
 * Shaders del fondo líquido (WebGL 2). Para cada píxel:
 *
 * 1. La distancia con signo (negativa dentro) al borde EXACTO de cada caja:
 *    a sus lados rectos y a los arcos de sus esquinas. Dentro o fuera se mira
 *    con el polígono sin redondear (par o impar), salvo en el cuadrado de
 *    cada esquina redondeada: ahí lo dice su arco.
 * 2. Una unión suave de esas distancias (`smooth min` cuadrático, de alcance
 *    limitado `k`): solo cambia algo donde dos cajas distintas están a menos
 *    de `k`. Lejos de las demás, cada caja queda tal cual, también las curvas
 *    hacia dentro entre sus líneas.
 * 3. El color de cada caja pesa según lo cerca que esté: en el puente, los
 *    colores se mezclan en degradado.
 *
 * Todo va en píxeles del canvas donde se pinta, así que se ve nítido a
 * cualquier zoom y a la resolución de exportación.
 *
 * Rendimiento: la distancia exacta recorre todas las esquinas de una caja.
 * Antes se mira la distancia al rectángulo de cada caja (que nunca es mayor):
 * lejos de todas, el píxel queda vacío sin más cuentas, y una caja que no
 * puede influir en el píxel no se recorre.
 *
 * Los comentarios van aquí, en JavaScript, y no dentro del GLSL: dentro de
 * un texto, el minificador no los quitaría y llegarían al navegador.
 */

export const VERTEX_SHADER = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`;

/*
 * Los datos de un grupo (ver `GooeyScene`), en píxeles:
 * - `corners`: dos texels por esquina, en su columna (ver `cornerTexels`).
 *   Fila 0: x, y, radio y largo del lado que sale. Fila 1: dirección de ese
 *   lado y centro del arco.
 * - Por caja: `boxInfo` (dónde empiezan sus esquinas, cuántas son, su
 *   alcance k y el sentido de su contorno), `boxBounds` (minX, minY, maxX,
 *   maxY) y `boxColors` (premultiplicado).
 * - `reach`: más allá de esto, desde el rectángulo de la caja más cercana, no
 *   se pinta.
 * - `origin`: el píxel del canvas de destino en gl_FragCoord = (0, 0), con la
 *   y hacia abajo.
 */
const DECLARATIONS = `
precision highp float;
precision highp int;
precision highp sampler2D;
const int MAX_BOXES = ${MAX_GOOEY_BOXES};
const float FAR = 1e9;
uniform sampler2D corners;
uniform int boxCount;
uniform vec4 boxInfo[MAX_BOXES];
uniform vec4 boxBounds[MAX_BOXES];
uniform vec4 boxColors[MAX_BOXES];
uniform float reach;
uniform vec2 origin;
out vec4 fragColor;
vec4 cornerAt(int index, int row) {
  return texelFetch(corners, ivec2(index, row), 0);
}
float distanceToBounds(vec2 point, vec4 bounds) {
  vec2 outside = max(max(bounds.xy - point, point - bounds.zw), 0.0);
  return length(outside);
}`;

/*
 * La distancia con signo de un punto al contorno de una caja. Por cada
 * esquina, en orden:
 * 1. el lado recto que sale de ella, entre su curva y la de la siguiente;
 * 2. el cruce con el polígono sin redondear: solo cuenta un lado que pasa por
 *    la altura del punto, a su derecha;
 * 3. el arco de la esquina, un cuarto de círculo hacia fuera o hacia dentro.
 *    En el cuadrado entre el centro del arco y el vértice, dentro o fuera lo
 *    dice el arco: en una esquina convexa (gira como el contorno, ver
 *    `windingOf`), dentro es el lado del centro; en una cóncava, el otro.
 *
 * En ese cuadrado no sirve el polígono sin redondear: un punto justo en uno
 * de sus lados cuenta como dentro o fuera según el lado (así cada cruce
 * cuenta una vez), y el cuadrado incluye esos lados. Con el borde de abajo
 * de una caja justo en el centro de una fila de píxeles (pasa al exportar),
 * esa fila se pintaría a lo ancho de las esquinas redondeadas.
 */
const DISTANCE_TO_BOX = `
float distanceToBox(vec2 point, int box) {
  int first = int(boxInfo[box].x);
  int last = first + int(boxInfo[box].y) - 1;
  float winding = boxInfo[box].w;
  vec4 current = cornerAt(first, 0);
  vec2 directionIn = cornerAt(last, 1).xy;
  float nearest = FAR;
  bool isInsidePolygon = false;
  bool isInCornerSquare = false;
  bool isInsideCorner = false;
  for (int index = first; index <= last; index++) {
    vec4 next = cornerAt(index == last ? first : index + 1, 0);
    vec4 directions = cornerAt(index, 1);
    vec2 directionOut = directions.xy;
    float radius = current.z;

    vec2 sideStart = current.xy + directionOut * radius;
    float along = clamp(
      dot(point - sideStart, directionOut),
      0.0,
      current.w - radius - next.z
    );
    vec2 toSide = point - sideStart - directionOut * along;
    nearest = min(nearest, dot(toSide, toSide));

    if ((current.y > point.y) != (next.y > point.y) &&
        point.x < current.x + (point.y - current.y) *
          (next.x - current.x) / (next.y - current.y)) {
      isInsidePolygon = !isInsidePolygon;
    }

    if (radius > 0.0) {
      vec2 fromCenter = point - directions.zw;
      float towardsSideIn = -dot(fromCenter, directionOut);
      float towardsSideOut = dot(fromCenter, directionIn);
      if (towardsSideIn >= 0.0 && towardsSideOut >= 0.0) {
        float centerDistance = length(fromCenter);
        float toArc = centerDistance - radius;
        nearest = min(nearest, toArc * toArc);
        if (towardsSideIn <= radius && towardsSideOut <= radius) {
          float turn = directionIn.x * directionOut.y -
            directionIn.y * directionOut.x;
          bool isConvex = turn * winding > 0.0;
          isInCornerSquare = true;
          isInsideCorner = (centerDistance <= radius) == isConvex;
        }
      }
    }

    directionIn = directionOut;
    current = next;
  }
  float distance = sqrt(nearest);
  bool isInside = isInCornerSquare ? isInsideCorner : isInsidePolygon;
  return isInside ? -distance : distance;
}`;

/*
 * El color de un píxel:
 * 1. Lejos (más que `reach`) del rectángulo de todas las cajas, vacío.
 * 2. La caja de rectángulo más cercano da una cota de la distancia mínima:
 *    una caja cuyo rectángulo está más lejos que esa cota más su alcance no
 *    cambia nada aquí, y no se recorre.
 * 3. Unión suave: cada caja a menos de k de la más cercana acerca el borde
 *    (como mucho k/4) y suma su color, más cuanto más cerca está.
 * 4. Borde suave: medio píxel a cada lado del contorno.
 */
const MAIN = `
void main() {
  vec2 point = vec2(origin.x + gl_FragCoord.x, origin.y - gl_FragCoord.y);

  float lowerBound[MAX_BOXES];
  int nearestBox = 0;
  for (int box = 0; box < boxCount; box++) {
    lowerBound[box] = distanceToBounds(point, boxBounds[box]);
    if (lowerBound[box] < lowerBound[nearestBox]) nearestBox = box;
  }
  if (lowerBound[nearestBox] >= reach) {
    fragColor = vec4(0.0);
    return;
  }

  float distances[MAX_BOXES];
  float upperBound = distanceToBox(point, nearestBox);
  int closestBox = nearestBox;
  for (int box = 0; box < boxCount; box++) {
    if (box == nearestBox) {
      distances[box] = upperBound;
    } else if (lowerBound[box] >= upperBound + boxInfo[box].z) {
      distances[box] = FAR;
    } else {
      distances[box] = distanceToBox(point, box);
      if (distances[box] < distances[closestBox]) closestBox = box;
    }
  }

  float closest = distances[closestBox];
  float shrink = 0.0;
  vec4 paint = boxColors[closestBox];
  float weight = 1.0;
  for (int box = 0; box < boxCount; box++) {
    if (box == closestBox) continue;
    float k = min(boxInfo[box].z, boxInfo[closestBox].z);
    float closeness = max(0.0, 1.0 - (distances[box] - closest) / k);
    shrink += 0.25 * k * closeness * closeness;
    paint += boxColors[box] * closeness;
    weight += closeness;
  }

  float coverage = clamp(0.5 - (closest - shrink), 0.0, 1.0);
  fragColor = paint / weight * coverage;
}`;

export const FRAGMENT_SHADER = `#version 300 es${DECLARATIONS}${DISTANCE_TO_BOX}${MAIN}`;
