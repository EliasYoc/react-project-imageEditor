import { CLEAR_HUE } from "./bubbles";
import {
  BOKEH_COLOR_COUNT,
  CLOUD_LAYERS_MODE,
  CLOUD_POSITION_CODES,
  FILTER_UNIT_WIDTH,
  MAX_BUBBLES,
  SHADER_MODES as MODE,
} from "./shaderParams";

/*
 * Los shaders de los filtros de foto, sacados del ejemplo «Filtros WebGL»:
 * un solo programa con una rama por filtro (`mode`). Mover un slider solo
 * cambia los uniforms, no recompila nada.
 *
 * - `amount`: el ajuste principal del filtro, de 0 a 1.
 * - `options`: sus ajustes propios (ver `toShaderParams`). Con los de partida,
 *   cada rama da las mismas constantes que el ejemplo.
 * - Los tamaños (grosor de la tinta, del píxel, del vidrio…) se miden en
 *   píxeles de una imagen de `FILTER_UNIT_WIDTH` de ancho (`unit`): el
 *   lienzo, la exportación a la resolución de la foto y las miniaturas se
 *   ven igual.
 * - `bubbles`: solo en Burbujas, dónde está cada una (ver `placeBubbles`).
 * - `cloudLayers`: solo en Nubes, la textura con las nubes que pinta antes
 *   su primer paso, más pequeña (ver `paintCloudLayers`).
 *
 * Diferencias con el ejemplo: la comparación con la original no está aquí
 * (la hace el lienzo, que recorta la capa) y se conserva la transparencia
 * de la foto (la salida lleva el alfa del píxel, premultiplicado).
 */

export const VERTEX_SHADER = `
attribute vec2 position;
varying vec2 uv;
void main() {
  // uv empieza arriba a la izquierda, como la textura (su fila 0 es la de
  // arriba de la foto).
  uv = vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5);
  gl_Position = vec4(position, 0.0, 1.0);
}`;

export const FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv;
uniform sampler2D photo;
uniform vec2 resolution;
uniform float time;
uniform float amount;
uniform vec4 options;
uniform int mode;
uniform vec4 bubbles[${MAX_BUBBLES}];
uniform vec3 bokehColors[${BOKEH_COLOR_COUNT}];
uniform sampler2D cloudLayers;

vec3 photoAt(vec2 point) {
  return texture2D(photo, clamp(point, 0.0, 1.0)).rgb;
}

float luma(vec3 color) {
  return dot(color, vec3(0.299, 0.587, 0.114));
}

float hash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

vec2 hash2(vec2 point) {
  return fract(sin(vec2(
    dot(point, vec2(127.1, 311.7)),
    dot(point, vec2(269.5, 183.3))
  )) * 43758.5453);
}

float noise(vec2 point) {
  vec2 cell = floor(point);
  vec2 inside = fract(point);
  inside = inside * inside * (3.0 - 2.0 * inside);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), inside.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), inside.x),
    inside.y
  );
}

// Cuánto cambia el brillo alrededor del punto (operador Sobel), mirando a
// radius píxeles.
float edgeAt(vec2 point, float radius) {
  vec2 offset = vec2(radius) / resolution;
  float a = luma(photoAt(point + offset * vec2(-1.0, -1.0)));
  float b = luma(photoAt(point + offset * vec2(0.0, -1.0)));
  float c = luma(photoAt(point + offset * vec2(1.0, -1.0)));
  float d = luma(photoAt(point + offset * vec2(-1.0, 0.0)));
  float f = luma(photoAt(point + offset * vec2(1.0, 0.0)));
  float g = luma(photoAt(point + offset * vec2(-1.0, 1.0)));
  float h = luma(photoAt(point + offset * vec2(0.0, 1.0)));
  float k = luma(photoAt(point + offset * vec2(1.0, 1.0)));
  return length(vec2(
    -a - 2.0 * d - g + c + 2.0 * f + k,
    -a - 2.0 * b - c + g + 2.0 * h + k
  ));
}

float bayer2(vec2 cell) {
  cell = floor(cell);
  return fract(cell.x * 0.5 + cell.y * cell.y * 0.75);
}

// Umbral del tramado Bayer de 4 × 4, de 0 a 1.
float bayer4(vec2 cell) {
  return bayer2(0.5 * cell) * 0.25 + bayer2(cell);
}

// Una capa de rayas de lápiz con ese ángulo y esa separación, un poco
// onduladas.
float hatch(vec2 point, float angle, float spacing) {
  float along = dot(point, vec2(cos(angle), sin(angle))) + noise(point * 0.07) * 2.0;
  float away = abs(fract(along / spacing) - 0.5) * spacing;
  return 1.0 - smoothstep(0.3, 1.0, away);
}

// options: x = pasos de color, y = detalle de los bordes.
vec3 drawing(vec3 color, float unit) {
  float threshold = mix(0.4, 0.08, options.y);
  float ink = smoothstep(
    threshold,
    threshold + 0.36,
    edgeAt(uv, max(mix(0.8, 2.4, amount) * unit, 1.0))
  );
  color = mix(color, floor(color * options.x + 0.5) / options.x, 0.45);
  color = mix(vec3(luma(color)), color, 1.3);
  return mix(color, vec3(0.06, 0.05, 0.07), ink * mix(0.6, 1.0, amount));
}

// options: x = separación del rayado, y = color de la foto en el trazo.
vec3 pencil(vec3 original, vec2 scaled, float unit) {
  float light = luma(original);
  float edge = smoothstep(0.1, 0.45, edgeAt(uv, max(1.3 * unit, 1.0)));
  float spacing = mix(3.0, 6.0, options.x);
  float strokes = (1.0 - smoothstep(0.45, 0.85, light)) * hatch(scaled, 0.785, spacing);
  strokes += (1.0 - smoothstep(0.25, 0.6, light)) * hatch(scaled, -0.785, spacing);
  strokes += (1.0 - smoothstep(0.08, 0.35, light)) * hatch(scaled, 0.1, spacing - 1.0);
  float graphite = clamp(
    (strokes * 0.45 + edge * 0.95) * mix(0.4, 1.4, amount) + (1.0 - light) * 0.18,
    0.0,
    1.0
  );
  vec3 paper = vec3(0.96, 0.95, 0.92) * (0.94 + 0.06 * noise(scaled * 0.5));
  vec3 lead = mix(vec3(0.17, 0.17, 0.2), original * 0.85, options.y);
  return mix(paper, lead, graphite);
}

// options: x = pasos de color, y = tramado, z = rejilla.
vec3 retro(float unit) {
  float size = max(floor(mix(3.0, 12.0, amount) * unit + 0.5), 2.0);
  vec2 pixel = uv * resolution;
  vec2 cell = floor(pixel / size);
  vec3 color = photoAt((cell + 0.5) * size / resolution);
  color = clamp(mix(vec3(luma(color)), color, 1.25), 0.0, 1.0);
  float threshold = mix(0.5, bayer4(cell), options.y);
  color = floor(color * options.x + threshold) / options.x;
  vec2 inside = fract(pixel / size);
  float isInside = step(1.0 / size, inside.x) * step(1.0 / size, inside.y);
  return color * mix(1.0, mix(0.82, 1.0, isInside), options.z);
}

// options: x = curvatura de la pantalla, y = blanco y negro.
vec3 television(float unit) {
  vec2 screen = uv * 2.0 - 1.0;
  float bulge = 0.08 * options.x;
  screen *= 1.0 + bulge * dot(screen, screen);
  screen /= 1.0 + bulge * 1.4;
  vec2 point = screen * 0.5 + 0.5;

  float line = floor(point.y * resolution.y / max(2.0 * unit, 1.0));
  float jitter = (hash(vec2(line, floor(time * 24.0))) - 0.5) * 0.003 * amount;
  float bar = 1.0 - smoothstep(0.0, 0.07, abs(point.y - fract(time * 0.12)));
  jitter += bar * 0.01 * amount * sin(point.y * 180.0 + time * 40.0);
  float tick = floor(time * 5.0);
  float tear = step(0.86, hash(vec2(tick, 3.0)))
    * step(abs(point.y - hash(vec2(tick, 9.0))), 0.04 + 0.06 * hash(vec2(tick, 5.0)));
  jitter += tear * (0.02 + 0.03 * hash(vec2(tick, 1.0))) * amount;

  vec2 shifted = point + vec2(jitter, 0.0);
  float split = 0.0035 * amount * (1.0 + tear * 3.0);
  vec3 color = vec3(
    photoAt(shifted + vec2(split, 0.0)).r,
    photoAt(shifted).g,
    photoAt(shifted - vec2(split, 0.0)).b
  );
  color = (color + photoAt(shifted - vec2(0.01, 0.0)) * 0.15 * amount) / (1.0 + 0.15 * amount);
  color = mix(color, vec3(luma(color)), mix(0.4 * amount, 1.0, options.y));
  float period = max(3.0 * unit, 2.0);
  color *= mix(1.0, 0.7 + 0.3 * (0.5 + 0.5 * sin(point.y * resolution.y * 6.2831 / period)), amount);
  color += (hash(uv * resolution + fract(time * 7.0) * 137.0) - 0.5) * 0.14 * amount;
  color *= 1.0 + bar * 0.18 * amount;
  color *= 1.0 - 0.04 * amount * (0.5 + 0.5 * sin(time * 55.0));
  color *= mix(1.0, 1.0 - smoothstep(0.45, 1.5, length(screen * vec2(0.9, 1.0))), 0.75 * amount);
  if (point.x < 0.0 || point.x > 1.0 || point.y < 0.0 || point.y > 1.0) color = vec3(0.0);
  return color;
}

// options: x = grosor del plomo, y = titileo de la luz.
vec3 stainedGlass(float unit) {
  float size = max(mix(8.0, 30.0, amount) * unit, 4.0);
  vec2 point = uv * resolution / size;
  vec2 cell = floor(point);
  vec2 inside = fract(point);
  float nearest = 9.0;
  float second = 9.0;
  vec2 center = vec2(0.0);
  vec2 glass = vec2(0.0);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 neighbor = vec2(float(i), float(j));
      vec2 seed = 0.12 + 0.76 * hash2(cell + neighbor);
      vec2 toSeed = neighbor + seed - inside;
      float squared = dot(toSeed, toSeed);
      if (squared < nearest) {
        second = nearest;
        nearest = squared;
        center = cell + neighbor + seed;
        glass = cell + neighbor;
      } else if (squared < second) {
        second = squared;
      }
    }
  }
  nearest = sqrt(nearest);
  second = sqrt(second);

  vec3 color = photoAt(center * size / resolution);
  color = mix(vec3(luma(color)), color, 1.35);
  float tone = hash(glass);
  color *= 0.82 + 0.32 * tone;
  color *= 0.92 + 0.12 * noise(point * 5.0 + tone * 10.0);
  color *= mix(1.18, 0.8, smoothstep(0.0, 0.75, nearest));
  color *= 1.0 + 0.2 * options.y * sin(time * 1.6 + tone * 6.2831);
  float lead = max(options.x * 2.0, 0.05);
  return mix(
    color,
    vec3(0.05, 0.045, 0.04),
    1.0 - smoothstep(0.05 * lead, 0.11 * lead, second - nearest)
  );
}

// options: x = viñeta, y = separación de los colores en el borde.
vec3 fisheye() {
  vec2 point = uv * 2.0 - 1.0;
  float radius = length(point);
  float bent = mix(radius, radius * radius, mix(0.25, 0.75, amount));
  vec2 lens = point * (bent / max(radius, 1e-4)) * 0.98;
  vec2 at = lens * 0.5 + 0.5;
  float split = 0.008 * options.y * radius * radius;
  vec3 color = vec3(
    photoAt(at + lens * split).r,
    photoAt(at).g,
    photoAt(at - lens * split).b
  );
  color *= mix(1.0, 1.0 - smoothstep(0.45, 1.08, radius), options.x);
  return color * (1.0 - smoothstep(0.975, 1.0, radius));
}

// options: x = reflejos, y = gotas (anillos), z = tinte frío.
vec3 wet(vec2 scaled, float unit) {
  vec2 aspect = vec2(resolution.x / resolution.y, 1.0);
  vec2 slope = vec2(0.0);
  slope.x += sin(scaled.y * 0.035 + time * 1.6) * 0.55
    + sin(scaled.y * 0.09 - time * 2.2 + scaled.x * 0.017) * 0.3
    + sin((scaled.x + scaled.y) * 0.05 + time * 3.1) * 0.15;
  slope.y += cos(scaled.x * 0.03 + time * 1.2) * 0.55
    + sin(scaled.x * 0.08 + time * 2.7 - scaled.y * 0.02) * 0.3
    + cos((scaled.x - scaled.y) * 0.045 - time * 2.6) * 0.15;
  if (options.y > 0.5) {
    for (int i = 0; i < 3; i++) {
      float index = float(i);
      float phase = (time + index * 1.7) / 4.0;
      float age = fract(phase) * 4.0;
      vec2 center = 0.15 + 0.7 * hash2(vec2(index * 13.0, floor(phase)));
      vec2 away = (uv - center) * aspect;
      float far = length(away);
      float front = age * 0.22;
      float envelope = exp(-abs(far - front) * 18.0) * (1.0 - age / 4.0);
      slope += away / (far + 1e-4) * sin((far - front) * 90.0) * envelope * 2.2;
    }
  }
  vec3 color = photoAt(uv + slope * amount * 7.0 * unit / resolution);
  float shine = pow(
    clamp(dot(normalize(vec3(-slope, 3.0)), normalize(vec3(0.4, 0.6, 1.0))), 0.0, 1.0),
    40.0
  );
  color += shine * 0.7 * options.x * amount;
  return mix(color, color * vec3(0.86, 0.96, 1.08), 0.4 * amount * options.z);
}

// Burbujas de jabón. amount = cuántas hay; cada una en bubbles[i]: x, y y
// radio en unidades, y su tono (o ${CLEAR_HUE} si es transparente). Como una
// película de jabón: casi transparente en el centro, brilla más hacia el
// borde (Fresnel) y ahí dobla un poco la foto hacia dentro. Lleva el reflejo
// de una ventana arriba a la izquierda y un puntito de luz enfrente.
vec3 soapBubbles(vec2 scaled, float unit) {
  vec2 bend = vec2(0.0);
  vec3 light = vec3(0.0);
  float shade = 1.0;
  for (int i = 0; i < ${MAX_BUBBLES}; i++) {
    if (float(i) >= amount) break;
    vec4 bubble = bubbles[i];
    vec2 away = (scaled - bubble.xy) / bubble.z;
    float far = length(away);
    if (far > 1.0) continue;
    // Un píxel y medio de borde suave, medido en radios.
    float edge = 1.5 / (unit * bubble.z);
    float inside = 1.0 - smoothstep(1.0 - edge, 1.0, far);
    bend -= away * pow(far, 4.0) * bubble.z * 0.12 * inside;
    vec3 film = 0.6 + 0.4 * cos(6.2831 * (
      bubble.w + far * 1.2 + away.y * 0.5 + time * 0.05 + vec3(0.0, 0.33, 0.67)
    ));
    vec3 tint = mix(film, vec3(0.9, 0.95, 1.0), step(bubble.w, -0.5));
    float rim = pow(far, 5.0) * 0.65
      + smoothstep(1.0 - 4.0 * edge, 1.0 - edge, far) * 0.4;
    float window = 1.0 - smoothstep(
      0.05,
      0.3,
      length((away - vec2(-0.4, -0.42)) * vec2(1.0, 1.5))
    );
    float spark = 1.0 - smoothstep(0.02, 0.09, length(away - vec2(0.42, 0.46)));
    light += (tint * rim + window * 0.55 + spark * 0.6) * inside;
    // Un borde algo más oscuro, para que se vean también sobre lo claro.
    shade *= 1.0 - 0.2 * smoothstep(0.75, 1.0, far) * inside;
  }
  return photoAt(uv + bend * unit / resolution) * shade + light;
}

// Cuatro números al azar entre 0 y 1 para un punto. Sin senos (el «hash
// without sine» de Dave Hoskins), más barato: Luces difusas lo llama
// hasta 36 veces por píxel, y Lluvia, 6.
vec4 hash4(vec2 point) {
  vec4 mixed = fract(point.xyxy * vec4(0.1031, 0.103, 0.0973, 0.1099));
  mixed += dot(mixed, mixed.wzxy + 33.33);
  return fract((mixed.xxyz + mixed.yzzw) * mixed.zywx);
}

// Uno de los colores de las luces (los del panel), según pick, de 0 a 1.
// WebGL 1 solo garantiza leer un array de uniforms con el índice de un
// bucle: por eso se busca así y no con bokehColors[int(...)].
vec3 bokehColor(float pick) {
  float index = floor(pick * ${BOKEH_COLOR_COUNT}.0);
  for (int k = 0; k < ${BOKEH_COLOR_COUNT}; k++) {
    if (float(k) == index) return bokehColors[k];
  }
  return bokehColors[0];
}

// Una capa de luces. La imagen se divide en celdas de cellSize unidades con
// una luz como mucho en cada una, en un punto al azar de la celda. Su radio
// (de radii.x a radii.y, por el tamaño) no pasa de una celda, así que basta
// mirar la celda del píxel y sus ocho vecinas: el coste no crece con la
// cantidad de luces. Devuelve cuánto de la foto deja pasar cada canal, para
// mezclarlas como el modo «Trama» (screen). seed separa las capas.
vec3 bokehLayer(
  vec2 scaled,
  float unit,
  float cellSize,
  vec2 radii,
  float strength,
  float seed
) {
  vec2 point = scaled / cellSize + seed;
  vec2 cell = floor(point);
  vec3 through = vec3(1.0);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 neighbor = cell + vec2(float(i), float(j));
      vec4 shape = hash4(neighbor + seed * 97.0);
      // Con más cantidad se encienden más celdas; las que ya tenían luz la
      // conservan.
      if (shape.x >= amount) continue;
      float radius = mix(radii.x, radii.y, shape.w * shape.w) * options.x;
      float far = length(point - neighbor - shape.yz) * cellSize / radius;
      if (far >= 1.0) continue;
      vec4 look = hash4(neighbor.yx + seed * 97.0 + 0.5);
      // Como en el ejemplo: un rato encendida, se apaga despacio y vuelve
      // (unos 4 s por vuelta a la velocidad de partida).
      float period = mix(3.5, 5.0, look.x);
      float wave = 0.5 + 0.5 * cos(6.2831 * (time * options.y / period + look.y));
      float glow = smoothstep(0.45, 0.85, wave);
      // El borde, en radios: como poco un píxel y medio, para que no se vea
      // dentado.
      float softness = clamp(options.z * (0.7 + 0.6 * look.z), 0.0, 1.0);
      float edge = max(1.5 / (unit * radius), 0.9 * softness);
      float disc = 1.0 - smoothstep(1.0 - edge, 1.0, far);
      // Las grandes de cada capa, algo más tenues.
      float opacity = strength * mix(1.0, 0.7, shape.w);
      through *= 1.0 - bokehColor(look.w) * disc * glow * opacity;
    }
  }
  return through;
}

// Luces difusas: una capa de luces grandes y tenues y otra de pequeñas
// y vivas, sobre la foto oscurecida. amount = la parte de las celdas con
// luz; options: x = tamaño, y = velocidad del brillo, z = desenfoque,
// w = oscurecer la foto.
vec3 bokeh(vec3 original, vec2 scaled, float unit) {
  vec3 through = bokehLayer(scaled, unit, 120.0, vec2(30.0, 58.0), 0.75, 0.0)
    * bokehLayer(scaled, unit, 64.0, vec2(14.0, 30.0), 1.0, 0.5);
  return 1.0 - (1.0 - original * (1.0 - options.w)) * through;
}

// Una capa de gotas de lluvia: lo que brilla el punto, de 0 a 1. fall es el
// punto en unidades, girado con el viento: x cruza la lluvia e y va en el
// sentido de la caída. La capa se divide en columnas de spacing unidades y
// cada columna en celdas de cellHeight, con una gota como mucho en cada una:
// cada píxel mira solo su celda. La raya (de lengths.x a lengths.y de largo)
// cabe entera en su celda; brilla más abajo, en la gota, y se apaga hacia
// arriba. Cada columna baja a su velocidad, para que las gotas no caigan en
// filas.
float rainLayer(
  vec2 fall,
  float unit,
  float spacing,
  float cellHeight,
  vec2 lengths,
  float width,
  float speed,
  float seed
) {
  float column = floor(fall.x / spacing);
  vec4 track = hash4(vec2(column, seed));
  float along = fall.y
    - time * speed * options.x * mix(0.85, 1.15, track.x)
    + track.y * cellHeight;
  float row = floor(along / cellHeight);
  vec4 drop = hash4(vec2(column, row) + seed * 53.0);
  // Con más cantidad caen más gotas; las que ya caían siguen igual.
  if (drop.x >= amount) return 0.0;
  float streak = mix(lengths.x, lengths.y, drop.y);
  float head = streak + drop.z * (cellHeight - streak);
  // 0 en la gota y 1 al final de la cola.
  float tail = (head - (along - row * cellHeight)) / streak;
  if (tail < 0.0 || tail > 1.0) return 0.0;
  float center = (0.2 + 0.6 * drop.w) * spacing;
  float across = abs(fall.x - column * spacing - center);
  // Como poco un píxel de ancho, para que la raya no parpadee.
  float halfWidth = max(width * 0.5, 1.0 / unit);
  return (1.0 - smoothstep(0.0, halfWidth, across)) * (1.0 - tail) * (1.0 - tail);
}

// El destello de los relámpagos, de 0 a 1. Cada tramo de 6 s tiene uno a
// veces, en un momento al azar, con un segundo destello poco después.
float lightning() {
  float slot = floor(time / 6.0);
  vec4 chance = hash4(vec2(slot, 7.0));
  if (chance.x > 0.6) return 0.0;
  float since = time - slot * 6.0 - chance.y * 4.5;
  if (since < 0.0) return 0.0;
  return exp(-since * 9.0)
    + 0.6 * step(0.18, since) * exp(-(since - 0.18) * 7.0);
}

// Lluvia: tres capas de gotas (lejanas, cortas y tenues; medias; y pocas
// cercanas, largas y borrosas) sobre la foto oscurecida y algo más fría.
// amount = cantidad; options: x = velocidad, y = viento (de -1 a 1, hasta
// 45° a cada lado), z = oscurecer la foto, w = relámpagos.
vec3 rain(vec3 original, vec2 scaled, float unit) {
  float angle = options.y * 0.785;
  vec2 down = vec2(sin(angle), cos(angle));
  vec2 fall = vec2(dot(scaled, vec2(down.y, -down.x)), dot(scaled, down));
  float drops = rainLayer(fall, unit, 14.0, 200.0, vec2(30.0, 60.0), 1.5, 900.0, 0.0) * 0.45
    + rainLayer(fall, unit, 28.0, 340.0, vec2(90.0, 180.0), 3.0, 1500.0, 1.0) * 0.75
    + rainLayer(fall, unit, 150.0, 800.0, vec2(220.0, 380.0), 16.0, 2400.0, 2.0) * 0.3;
  vec3 cold = vec3(0.9, 0.97, 1.06);
  vec3 base = original * mix(vec3(1.0), cold, min(options.z * 3.0, 1.0))
    * (1.0 - options.z);
  // Las gotas aclaran lo de detrás, como el modo «Trama» (screen).
  vec3 color = 1.0 - (1.0 - base) * (1.0 - vec3(0.85, 0.9, 1.0) * min(drops, 1.0));
  if (options.w > 0.5) {
    color += lightning() * 0.6 * mix(vec3(0.85, 0.9, 1.0), original, 0.5);
  }
  return color;
}

// Un número al azar entre 0 y 1 para un punto. Sin senos, como hash4: el
// ruido de los bordes de las nubes avanza con el viento y, en un video
// largo, llega a coordenadas de miles; ahí el seno pierde precisión en
// algunos móviles y el ruido sale a cuadros.
float hash1(vec2 point) {
  vec3 mixed = fract(point.xyx * 0.1031);
  mixed += dot(mixed, mixed.yzx + 33.33);
  return fract((mixed.x + mixed.y) * mixed.z);
}

// Ruido suave de 0 a 1 (como noise, pero con hash1).
float cloudNoise(vec2 point) {
  vec2 cell = floor(point);
  vec2 inside = fract(point);
  inside = inside * inside * (3.0 - 2.0 * inside);
  return mix(
    mix(hash1(cell), hash1(cell + vec2(1.0, 0.0)), inside.x),
    mix(hash1(cell + vec2(0.0, 1.0)), hash1(cell + vec2(1.0, 1.0)), inside.x),
    inside.y
  );
}

// El carril lane de una capa de nubes: x = su línea de base (en unidades,
// hacia abajo) e y = su orden desde el borde (0 el más cercano); y < 0 si
// no hay (cada borde tiene hasta lanes carriles). Van paralelos al borde
// por el que pasan las nubes (options.w, ver CLOUD_POSITION_CODES); con los
// dos bordes, se alternan.
vec2 cloudLane(int lane, float height, float size, float lanes) {
  bool isBoth = abs(options.w - ${CLOUD_POSITION_CODES.both}.0) < 0.5;
  bool fromBottom = isBoth
    ? mod(float(lane), 2.0) > 0.5
    : abs(options.w - ${CLOUD_POSITION_CODES.bottom}.0) < 0.5;
  float order = isBoth ? floor(float(lane) / 2.0) : float(lane);
  if (order >= lanes) return vec2(0.0, -1.0);
  // Abajo, el primer carril queda por debajo del borde: solo asoman las
  // cimas, como un banco de nubes.
  float fromEdge = (fromBottom ? -0.05 : 0.4) * size + order * 0.32 * size;
  return vec2(fromBottom ? height - fromEdge : fromEdge, order);
}

// Una capa de nubes: x = cuánto cubre el punto (de 0 a 1) e y = cuánta luz
// le da (0 en la sombra, 1 donde da el sol, que viene de arriba). Cada nube
// es un cúmulo: seis bolas sobre una base plana, más grandes hacia su cima.
// Cada carril se divide en celdas de size unidades con una nube como mucho, y
// el píxel mira su celda y las de al lado, porque una nube puede salirse de
// la suya.
vec2 cloudLayer(vec2 scaled, float size, float lanes, float drift, float seed) {
  float height = resolution.y / resolution.x * ${FILTER_UNIT_WIDTH}.0;
  // Lo que cubre la bola más cubierta. Fuera de las bolas, lo lejos que
  // queda la más cercana.
  float best = -1.0;
  // La luz es la media de la de cada bola, pesando más las que cubren más:
  // así no se ven cortes donde se tocan dos.
  float lightSum = 0.0;
  float weightSum = 0.0001;
  for (int lane = 0; lane < 4; lane++) {
    vec2 place = cloudLane(lane, height, size, lanes);
    if (place.y < 0.0) continue;
    // Lo que puede ocupar una nube del carril, de arriba abajo: si el punto
    // queda fuera, no hace falta mirarlas.
    if (scaled.y > place.x + size * 0.3 || scaled.y < place.x - size * 1.6) continue;
    // Con más cantidad hay más nubes, y más lejos del borde.
    float chance = mix(0.3, 1.0, amount) - place.y * mix(0.25, 0.2, amount);
    float along = scaled.x - drift * (1.0 + 0.12 * place.y);
    float cell = floor(along / size);
    for (int k = -1; k <= 1; k++) {
      float column = cell + float(k);
      vec4 cloud = hash4(vec2(column, float(lane) + seed * 11.0));
      if (cloud.x >= chance) continue;
      // Una nube no es igual a otra: ancho, alto, sitio en la celda, altura
      // y dónde queda su cima salen al azar. Con estos límites, ni la más
      // grande pasa de la celda de al lado (llega a 1,2 celdas de su centro,
      // que se aparta 0,2 como mucho): el píxel la ve desde las tres celdas
      // que mira, y no se corta.
      vec4 shape = fract(cloud.wxyz * 13.7 + cloud.zwxy * 5.3);
      float width = size * mix(0.6, 1.15, cloud.y);
      float tall = width * mix(0.32, 0.48, cloud.z);
      float peak = mix(0.3, 0.7, shape.x);
      float base = place.x + (shape.y - 0.5) * 0.3 * size;
      vec2 local = vec2(
        along - (column + 0.5 + (cloud.w - 0.5) * 0.4) * size,
        scaled.y - base
      );
      // Fuera de lo que puede ocupar esta nube, no hace falta mirar sus bolas.
      if (
        abs(local.x) > width * 0.5 + tall * 1.3 ||
        local.y > size * 0.12 ||
        local.y < -tall * 2.3
      ) continue;
      for (int i = 0; i < 6; i++) {
        // Cuatro números al azar para la bola, sacados de los de la nube.
        vec4 puff = fract(cloud.yzwx * (7.31 * float(i + 1)) + shape * 3.7);
        float t = (float(i) + 0.5) / 6.0;
        float fromPeak = (t - peak) / max(peak, 1.0 - peak);
        // Las bolas crecen y menguan un poco: la nube parece que hierve.
        float radius = tall * mix(0.5, 0.85, 1.0 - fromPeak * fromPeak)
          * mix(0.75, 1.2, puff.x)
          * (1.0 + 0.06 * sin(time * options.x * 0.7 + puff.y * 6.28));
        vec2 center = vec2(
          (t - 0.5 + (puff.z - 0.5) * 0.15) * width * 0.85,
          -radius * mix(0.4, 0.9, puff.w)
        );
        vec2 away = (local - center) / radius;
        // Dentro de la bola y por encima de la base plana de la nube.
        float inside = min(
          1.0 - length(away),
          (size * 0.03 - local.y) / (size * 0.08)
        );
        best = max(best, inside);
        // Cada bola, más clara por arriba; y la nube, más gris en la base.
        float puffLight = mix(
          0.5 - 0.5 * away.y,
          clamp(-local.y / tall, 0.0, 1.0),
          0.45
        );
        // Pesa mucho más la que más cubre (como una potencia 8, más barata
        // que una exponencial).
        float weight = clamp(inside + 0.6, 0.0, 1.0);
        weight *= weight;
        weight *= weight;
        weight *= weight;
        lightSum += puffLight * weight;
        weightSum += weight;
      }
    }
  }
  if (best < -0.4) return vec2(0.0, 1.0);
  // Bordes de algodón: el ruido empuja el borde hacia dentro y hacia fuera.
  vec2 fluff = vec2(scaled.x - drift, scaled.y) + time * options.x * 3.0;
  float wisp = cloudNoise(fluff / 45.0 + seed) * 0.65
    + cloudNoise(fluff / 18.0 + seed) * 0.35;
  float alpha = smoothstep(0.0, 0.2, best + (wisp - 0.5) * 0.35);
  float light = lightSum / weightSum * 1.15 + (wisp - 0.5) * 0.25;
  return vec2(alpha, clamp(light, 0.0, 1.0));
}

// El primer paso de Nubes (CLOUD_LAYERS_MODE): las dos capas de cúmulos, sin
// la foto, en una textura pequeña. x e y: cuánto cubren y cuánta luz tienen
// las del fondo (más pequeñas, lentas y algo transparentes); z y w, las de
// delante (más grandes y rápidas). amount = cantidad; options: x =
// velocidad, y = viento (de -1 a 1), w = por dónde pasan.
vec4 cloudLayersAt(vec2 scaled) {
  float drift = time * options.x * options.y * 40.0;
  return vec4(
    cloudLayer(scaled, 240.0, 2.0, drift * 0.5, 1.0),
    cloudLayer(scaled, 420.0, 3.0, drift, 0.0)
  );
}

// El segundo paso de Nubes: la textura del primero, estirada suavizada,
// sobre la foto entera. options.z = tormenta.
vec3 clouds(vec3 original) {
  // La fila 0 de la textura es la de abajo, al revés que la de la foto.
  vec4 layers = texture2D(cloudLayers, vec2(uv.x, 1.0 - uv.y));
  vec3 lit = mix(vec3(1.0), vec3(0.55, 0.57, 0.62), options.z);
  vec3 shadow = mix(vec3(0.62, 0.67, 0.76), vec3(0.2, 0.21, 0.25), options.z);
  vec3 color = original * (1.0 - 0.3 * options.z);
  vec3 far = mix(shadow, lit, layers.y) * vec3(0.94, 0.96, 1.0);
  color = mix(color, far, layers.x * 0.8);
  return mix(color, mix(shadow, lit, layers.w), layers.z * 0.96);
}

void main() {
  float unit = resolution.x / ${FILTER_UNIT_WIDTH}.0;
  vec2 scaled = uv * resolution / unit;
  if (mode == ${CLOUD_LAYERS_MODE}) {
    gl_FragColor = cloudLayersAt(scaled);
    return;
  }
  vec4 pixel = texture2D(photo, uv);
  vec3 color = pixel.rgb;
  if (mode == ${MODE.drawing}) color = drawing(pixel.rgb, unit);
  else if (mode == ${MODE.pencil}) color = pencil(pixel.rgb, scaled, unit);
  else if (mode == ${MODE.retro}) color = retro(unit);
  else if (mode == ${MODE.tv}) color = television(unit);
  else if (mode == ${MODE.stainedGlass}) color = stainedGlass(unit);
  else if (mode == ${MODE.fisheye}) color = fisheye();
  else if (mode == ${MODE.wet}) color = wet(scaled, unit);
  else if (mode == ${MODE.bubbles}) color = soapBubbles(scaled, unit);
  else if (mode == ${MODE.bokeh}) color = bokeh(pixel.rgb, scaled, unit);
  else if (mode == ${MODE.rain}) color = rain(pixel.rgb, scaled, unit);
  else if (mode == ${MODE.clouds}) color = clouds(pixel.rgb);
  // Con el alfa premultiplicado, como lo espera el canvas.
  gl_FragColor = vec4(clamp(color, 0.0, 1.0) * pixel.a, pixel.a);
}`;
