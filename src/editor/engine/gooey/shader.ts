import { MAX_GOOEY_BOXES } from "./gooeyGeometry";

/*
 * Shaders del fondo líquido (WebGL 2). Se pinta en dos pasadas:
 *
 * - Cálculo (`SHADE_FRAGMENT_SHADER`), una vez por escena: para cada píxel
 *   de la zona del grupo, su color y cuál es su caja más cercana, en dos
 *   texturas a la vez.
 * - Recorte (`MASK_FRAGMENT_SHADER`), una vez por texto: copia de esas
 *   texturas solo los píxeles cuya caja más cercana es la suya. Cada texto
 *   pinta así su parte de la figura (su caja y la mitad de cada puente), a su
 *   altura en el orden de capas.
 *
 * Con varias cajas amontonadas, las partes de los textos se pisan mucho: si
 * cada texto calculara la suya, cada píxel se calcularía una vez por texto.
 *
 * Para cada píxel, el cálculo:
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

/** Un triángulo que cubre lo que se pinta; los dos programas lo usan en la posición 0. */
export const VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec2 position;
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
 *   maxY), `boxColors` (premultiplicado) y `boxReaches` (hasta dónde llega
 *   su parte más allá de su rectángulo).
 * - `origin`: el píxel del canvas de destino en gl_FragCoord = (0, 0). Las
 *   texturas del cálculo guardan la zona con su fila de arriba en la 0, así
 *   que la y no se invierte.
 *
 * Salidas: el color (premultiplicado) y la caja más cercana más uno (0: el
 * píxel queda vacío).
 */
const SHADE_DECLARATIONS = `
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
uniform float boxReaches[MAX_BOXES];
uniform vec2 origin;
layout(location = 0) out vec4 fragColor;
layout(location = 1) out uint fragOwner;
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
 * 1. Fuera del alcance de todas las cajas (más lejos de su rectángulo que
 *    su `boxReaches`), vacío: un píxel pintado está dentro del alcance de su
 *    caja más cercana.
 * 2. La caja de rectángulo más cercano da una cota de la distancia mínima.
 *    Una caja cuyo rectángulo está más lejos que esa cota más su alcance no
 *    cambia nada aquí, y no se recorre. La distancia de esa caja se guarda
 *    antes del bucle: las demás se comparan con ella, y en GLSL un array sin
 *    valor tiene basura. Con dos cajas a la misma distancia (pasa en zonas
 *    enteras si sus bordes coinciden), el píxel es de la de más arriba en el
 *    orden de capas (la de índice mayor): tapa las letras de la de abajo,
 *    como sin el efecto. El color no cambia: la mezcla es simétrica.
 * 3. Unión suave: cada caja a menos de k de la más cercana acerca el borde
 *    (como mucho k/4) y suma su color, más cuanto más cerca está.
 * 4. Borde suave: medio píxel a cada lado del contorno.
 */
const SHADE_MAIN = `
void main() {
  vec2 point = origin + gl_FragCoord.xy;
  fragColor = vec4(0.0);
  fragOwner = 0u;

  float lowerBound[MAX_BOXES];
  int nearestBox = 0;
  bool isWithinReach = false;
  for (int box = 0; box < boxCount; box++) {
    lowerBound[box] = distanceToBounds(point, boxBounds[box]);
    if (lowerBound[box] < lowerBound[nearestBox]) nearestBox = box;
    if (lowerBound[box] < boxReaches[box]) isWithinReach = true;
  }
  if (!isWithinReach) return;

  float distances[MAX_BOXES];
  float upperBound = distanceToBox(point, nearestBox);
  distances[nearestBox] = upperBound;
  int closestBox = nearestBox;
  for (int box = 0; box < boxCount; box++) {
    if (box == nearestBox) continue;
    if (lowerBound[box] >= upperBound + boxInfo[box].z) {
      distances[box] = FAR;
      continue;
    }
    distances[box] = distanceToBox(point, box);
    bool isTied = distances[box] == distances[closestBox];
    if (distances[box] < distances[closestBox] || isTied && box > closestBox) {
      closestBox = box;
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
  fragOwner = uint(closestBox + 1);
}`;

export const SHADE_FRAGMENT_SHADER = `#version 300 es${SHADE_DECLARATIONS}${DISTANCE_TO_BOX}${SHADE_MAIN}`;

/*
 * El recorte de la parte de una caja: copia el color calculado de los
 * píxeles cuya caja más cercana es `owner` (más uno, como lo guarda el
 * cálculo) y deja vacíos los demás.
 *
 * `texelOrigin` pasa del píxel del canvas de WebGL (gl_FragCoord, con la y
 * hacia arriba) al texel de las texturas del cálculo (con la y hacia abajo):
 * x + texelOrigin.x, texelOrigin.y - y.
 */
export const MASK_FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;
uniform sampler2D shadedColors;
uniform usampler2D shadedOwners;
uniform uint owner;
uniform ivec2 texelOrigin;
out vec4 fragColor;
void main() {
  ivec2 fragment = ivec2(gl_FragCoord.xy);
  ivec2 texel = ivec2(texelOrigin.x + fragment.x, texelOrigin.y - fragment.y);
  bool isOwn = texelFetch(shadedOwners, texel, 0).r == owner;
  fragColor = isOwn ? texelFetch(shadedColors, texel, 0) : vec4(0.0);
}`;
