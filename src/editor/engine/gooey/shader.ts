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
 * 4. Solo se pinta el píxel si su caja más cercana es `owner`: cada texto
 *    pinta su parte de la figura (su caja y la mitad de cada puente), a su
 *    altura en el orden de capas.
 *
 * Todo va en píxeles del canvas donde se pinta, así que se ve nítido a
 * cualquier zoom y a la resolución de exportación.
 *
 * Rendimiento: la distancia exacta recorre todas las esquinas de una caja.
 * Antes se mira la distancia con signo al rectángulo de cada caja, que nunca
 * es mayor: la caja está dentro de su rectángulo, así que dentro de ella su
 * borde está más cerca que el del rectángulo. Lejos de todas, el píxel queda
 * vacío sin más cuentas, y una caja que no puede influir en el píxel no se
 * recorre. (Sin signo, dentro del rectángulo valdría 0, que no es una cota
 * de una distancia negativa.)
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
 * - `owner`: la caja cuya parte se pinta.
 * - `origin`: el píxel del canvas de destino en gl_FragCoord = (0, 0), con la
 *   y hacia abajo.
 */
const DECLARATIONS = `
precision highp float;
precision highp int;
precision highp sampler2D;
const int MAX_BOXES = ${MAX_GOOEY_BOXES};
const float FAR = 1e9;
const float TIE = 0.01;
uniform sampler2D corners;
uniform int boxCount;
uniform vec4 boxInfo[MAX_BOXES];
uniform vec4 boxBounds[MAX_BOXES];
uniform vec4 boxColors[MAX_BOXES];
uniform float reach;
uniform int owner;
uniform vec2 origin;
out vec4 fragColor;
vec4 cornerAt(int index, int row) {
  return texelFetch(corners, ivec2(index, row), 0);
}
float distanceToBounds(vec2 point, vec4 bounds) {
  vec2 center = (bounds.xy + bounds.zw) * 0.5;
  vec2 halfSize = (bounds.zw - bounds.xy) * 0.5;
  vec2 fromEdges = abs(point - center) - halfSize;
  return length(max(fromEdges, 0.0)) + min(max(fromEdges.x, fromEdges.y), 0.0);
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
 * 1. Lejos (más que `reach`) del rectángulo de `owner`, vacío: un píxel
 *    pintado está a menos de `reach` de su caja más cercana.
 * 2. La caja de rectángulo más cercano da una cota de la distancia mínima.
 *    Si `owner` está seguro más lejos que esa cota (por su rectángulo o por
 *    su distancia), el píxel es de otro texto: se deja sin más cuentas. Así
 *    un píxel que no es suyo cuesta como mucho dos distancias.
 * 3. Una caja cuyo rectángulo está más lejos que esa cota más su alcance no
 *    cambia nada aquí, y no se recorre. Si `owner` no es la más cercana, el
 *    píxel lo pinta otro texto. Las distancias de la caja de rectángulo más
 *    cercano y de `owner` se guardan antes del bucle: las demás se comparan
 *    con ellas, y en GLSL un array sin valor tiene basura.
 *
 * `TIE`: la distancia al rectángulo y la exacta se calculan de forma
 * distinta, y junto a un lado de la caja valen lo mismo salvo por el
 * redondeo; también la de una caja calculada en dos sitios del shader. Sin
 * margen, el redondeo deja sin pintar trozos enteros de una caja (donde ese
 * lado es el más cercano) o una línea en el puente. Con él, un píxel casi a la
 * misma distancia de dos cajas lo pintan las dos (no se nota), nunca ninguna.
 * 4. Unión suave: cada caja a menos de k de la más cercana acerca el borde
 *    (como mucho k/4) y suma su color, más cuanto más cerca está.
 * 5. Borde suave: medio píxel a cada lado del contorno.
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
  if (lowerBound[owner] >= reach) {
    fragColor = vec4(0.0);
    return;
  }

  float upperBound = distanceToBox(point, nearestBox);
  if (lowerBound[owner] > upperBound + TIE) {
    fragColor = vec4(0.0);
    return;
  }
  float ownerDistance =
    owner == nearestBox ? upperBound : distanceToBox(point, owner);
  if (ownerDistance > upperBound + TIE) {
    fragColor = vec4(0.0);
    return;
  }

  float distances[MAX_BOXES];
  distances[nearestBox] = upperBound;
  distances[owner] = ownerDistance;
  int closestBox = nearestBox;
  for (int box = 0; box < boxCount; box++) {
    if (box == nearestBox) continue;
    if (box != owner) {
      if (lowerBound[box] >= upperBound + boxInfo[box].z) {
        distances[box] = FAR;
        continue;
      }
      distances[box] = distanceToBox(point, box);
    }
    if (distances[box] < distances[closestBox]) closestBox = box;
  }

  if (ownerDistance > distances[closestBox] + TIE) {
    fragColor = vec4(0.0);
    return;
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
