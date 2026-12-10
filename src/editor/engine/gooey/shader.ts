import { MAX_GOOEY_BOXES } from "./gooeyGeometry";

/*
 * Shaders del fondo líquido (WebGL 2). Para cada píxel:
 *
 * 1. La distancia con signo (negativa dentro) al borde EXACTO de cada caja:
 *    a sus lados rectos y a los arcos de sus esquinas. Dentro o fuera se mira
 *    con el polígono sin redondear (par o impar) y se corrige en el cuadrado
 *    de cada esquina redondeada, entre el arco y el vértice.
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
 */

export const VERTEX_SHADER = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

const int MAX_BOXES = ${MAX_GOOEY_BOXES};
const float FAR = 1e9;

// Dos texels por esquina (columna), en píxeles (ver cornerTexels):
// fila 0: x, y, radio y largo del lado que sale; fila 1: dirección de ese
// lado y centro del arco.
uniform sampler2D corners;
uniform int boxCount;
// Por caja: dónde empiezan sus esquinas, cuántas son y su alcance k.
uniform vec4 boxInfo[MAX_BOXES];
// Por caja: minX, minY, maxX, maxY.
uniform vec4 boxBounds[MAX_BOXES];
// Por caja: color premultiplicado.
uniform vec4 boxColors[MAX_BOXES];
// Más allá de esto (desde el rectángulo de la caja más cercana) no se pinta.
uniform float reach;
// Píxel del canvas de destino en gl_FragCoord = (0, 0), con la y hacia abajo.
uniform vec2 origin;

out vec4 fragColor;

vec4 cornerAt(int index, int row) {
  return texelFetch(corners, ivec2(index, row), 0);
}

float distanceToBounds(vec2 point, vec4 bounds) {
  vec2 outside = max(max(bounds.xy - point, point - bounds.zw), 0.0);
  return length(outside);
}

float distanceToBox(vec2 point, int box) {
  int first = int(boxInfo[box].x);
  int last = first + int(boxInfo[box].y) - 1;
  vec4 current = cornerAt(first, 0);
  vec2 directionIn = cornerAt(last, 1).xy;
  float nearest = FAR;
  bool isInside = false;
  for (int index = first; index <= last; index++) {
    vec4 next = cornerAt(index == last ? first : index + 1, 0);
    vec4 directions = cornerAt(index, 1);
    vec2 directionOut = directions.xy;
    float radius = current.z;

    // El lado recto, entre la curva de esta esquina y la de la siguiente.
    vec2 sideStart = current.xy + directionOut * radius;
    float along = clamp(
      dot(point - sideStart, directionOut),
      0.0,
      current.w - radius - next.z
    );
    vec2 toSide = point - sideStart - directionOut * along;
    nearest = min(nearest, dot(toSide, toSide));

    // Cruce con el polígono sin redondear: solo cuenta un lado que pasa por
    // la altura del punto, a su derecha.
    if ((current.y > point.y) != (next.y > point.y) &&
        point.x < current.x + (point.y - current.y) *
          (next.x - current.x) / (next.y - current.y)) {
      isInside = !isInside;
    }

    // El arco de la esquina: un cuarto de círculo, hacia fuera o hacia dentro.
    if (radius > 0.0) {
      vec2 fromCenter = point - directions.zw;
      float towardsSideIn = -dot(fromCenter, directionOut);
      float towardsSideOut = dot(fromCenter, directionIn);
      if (towardsSideIn >= 0.0 && towardsSideOut >= 0.0) {
        float centerDistance = length(fromCenter);
        float toArc = centerDistance - radius;
        nearest = min(nearest, toArc * toArc);
        // Entre el arco y el vértice: lo contrario que el polígono sin redondear.
        if (towardsSideIn <= radius && towardsSideOut <= radius &&
            centerDistance > radius) {
          isInside = !isInside;
        }
      }
    }

    directionIn = directionOut;
    current = next;
  }
  float distance = sqrt(nearest);
  return isInside ? -distance : distance;
}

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

  // La caja de rectángulo más cercano da una cota de la distancia mínima:
  // una caja más lejos que esa cota más su alcance no cambia nada aquí.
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

  // Unión suave: cada caja a menos de k de la más cercana acerca el borde
  // (como mucho k/4) y suma su color.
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

  // Borde suave: medio píxel a cada lado del contorno.
  float coverage = clamp(0.5 - (closest - shrink), 0.0, 1.0);
  fragColor = paint / weight * coverage;
}`;
