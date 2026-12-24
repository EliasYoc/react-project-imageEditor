import type { WeatherDesign } from "../../model/types";
import { WEATHER_SIZE } from "./weatherDefaults";

/** El número de cada diseño en el shader (uniform `design`). */
export const WEATHER_SHADER_DESIGNS: Record<WeatherDesign, number> = {
  sunny: 0,
  partlyCloudy: 1,
  cloudy: 2,
  rain: 3,
  storm: 4,
  snow: 5,
  fog: 6,
  night: 7,
};

export const WEATHER_VERTEX_SHADER = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

/*
 * Las escenas del clima, en unidades del sticker: de 0 a SIZE, con el origen
 * arriba a la izquierda, como el resto del dibujo. Todo sale del segundo
 * (`time`), sin estado: el lienzo, la vista previa y el video exportado
 * coinciden, y se puede pedir cualquier momento. Abajo a la izquierda va la
 * temperatura (la escribe drawWeather): ahí las escenas dejan sitio.
 */
export const WEATHER_FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform float side;
uniform float time;
uniform int design;

const float SIZE = ${WEATHER_SIZE}.0;

// Cuatro números al azar entre 0 y 1 para un punto, sin senos (como en los
// filtros): con coordenadas grandes, el seno pierde precisión en algunos
// móviles.
vec4 hash4(vec2 point) {
  vec4 mixed = fract(point.xyxy * vec4(0.1031, 0.103, 0.0973, 0.1099));
  mixed += dot(mixed, mixed.wzxy + 33.33);
  return fract((mixed.xxyz + mixed.yzzw) * mixed.zywx);
}

float hash1(vec2 point) {
  vec3 mixed = fract(point.xyx * 0.1031);
  mixed += dot(mixed, mixed.yzx + 33.33);
  return fract((mixed.x + mixed.y) * mixed.z);
}

// Ruido suave de 0 a 1.
float noise(vec2 point) {
  vec2 cell = floor(point);
  vec2 inside = fract(point);
  inside = inside * inside * (3.0 - 2.0 * inside);
  return mix(
    mix(hash1(cell), hash1(cell + vec2(1.0, 0.0)), inside.x),
    mix(hash1(cell + vec2(0.0, 1.0)), hash1(cell + vec2(1.0, 1.0)), inside.x),
    inside.y
  );
}

float fbm(vec2 point) {
  return noise(point) * 0.55
    + noise(point * 2.03 + 17.0) * 0.3
    + noise(point * 4.01 + 31.0) * 0.15;
}

vec3 over(vec3 under, vec3 color, float alpha) {
  return mix(under, color, clamp(alpha, 0.0, 1.0));
}

vec3 vertical(vec3 top, vec3 bottom, vec2 p) {
  return mix(top, bottom, clamp(p.y / SIZE, 0.0, 1.0));
}

// El sol: disco, brillo alrededor y dos coronas de rayos que giran despacio
// en sentidos contrarios. Late un poco.
vec3 paintSun(vec3 under, vec2 p, vec2 center, float radius, float aa) {
  float r = radius * (1.0 + 0.025 * sin(time * 1.8));
  vec2 d = p - center;
  float dist = length(d);
  float outside = max(dist - r, 0.0);
  float angle = atan(d.y, d.x);
  float rays = pow(max(cos(angle * 12.0 + time * 0.3), 0.0), 3.0) * 0.55
    + pow(max(cos(angle * 7.0 - time * 0.2 + 1.0), 0.0), 4.0) * 0.45;
  float rayFade = exp(-outside / (radius * 1.4))
    * smoothstep(0.0, radius * 0.15, outside);
  vec3 color = under + vec3(1.0, 0.95, 0.75) * rays * rayFade * 0.3;
  color += vec3(1.0, 0.85, 0.45) * (
    0.5 * exp(-outside / (radius * 0.35)) + 0.25 * exp(-outside / (radius * 1.2))
  );
  vec3 disk = mix(
    vec3(1.0, 0.985, 0.91),
    vec3(1.0, 0.76, 0.24),
    smoothstep(0.0, r * 1.2, length(d + vec2(0.15, 0.18) * r))
  );
  return mix(min(color, vec3(1.0)), disk, 1.0 - smoothstep(r - aa, r + aa, dist));
}

// Una nube de algodón: tres bolas sobre una base plana, con los bordes
// deshilachados por el ruido. size es su medio ancho. x = cuánto cubre (de 0
// a 1), y = la luz (1 arriba, 0 abajo).
vec2 cloud(vec2 p, vec2 center, float size, float aa, float seed) {
  vec2 q = (p - center) / size;
  float d = length(q - vec2(-0.48, 0.02)) - 0.36;
  d = min(d, length(q - vec2(0.02, -0.16)) - 0.5);
  d = min(d, length(q - vec2(0.52, 0.04)) - 0.34);
  d = min(d, length(q - vec2(clamp(q.x, -0.72, 0.72), 0.14)) - 0.2);
  d += (noise(q * 5.0 + seed * 13.0 + time * 0.15) - 0.5) * 0.09;
  float edge = aa / size + 0.02;
  return vec2(
    1.0 - smoothstep(-edge, edge, d),
    clamp(0.5 - q.y * 0.9, 0.0, 1.0)
  );
}

vec3 paintCloud(
  vec3 under,
  vec2 p,
  vec2 center,
  float size,
  float aa,
  float seed,
  vec3 lit,
  vec3 shade,
  float alpha
) {
  vec2 shape = cloud(p, center, size, aa, seed);
  return over(under, mix(shade, lit, shape.y), shape.x * alpha);
}

// Una capa de lluvia (como rainLayer en los filtros): columnas de spacing
// unidades y celdas de cellHeight, con una raya como mucho en cada una. La
// raya brilla más abajo, en la gota, y se apaga hacia arriba.
float rainLayer(
  vec2 fall,
  float aa,
  float spacing,
  float cellHeight,
  vec2 lengths,
  float width,
  float speed,
  float density,
  float seed
) {
  float column = floor(fall.x / spacing);
  vec4 track = hash4(vec2(column, seed));
  float along = fall.y
    - time * speed * mix(0.85, 1.15, track.x)
    + track.y * cellHeight;
  float row = floor(along / cellHeight);
  vec4 drop = hash4(vec2(column, row) + seed * 53.0);
  if (drop.x >= density) return 0.0;
  float streak = mix(lengths.x, lengths.y, drop.y);
  float head = streak + drop.z * (cellHeight - streak);
  float tail = (head - (along - row * cellHeight)) / streak;
  if (tail < 0.0 || tail > 1.0) return 0.0;
  float center = (0.2 + 0.6 * drop.w) * spacing;
  float across = abs(fall.x - column * spacing - center);
  float halfWidth = max(width * 0.5, aa);
  return (1.0 - smoothstep(0.0, halfWidth, across)) * (1.0 - tail) * (1.0 - tail);
}

// Lluvia algo inclinada, en dos capas: lejana (fina y tenue) y cercana.
// Empieza bajo la nube. heavy acelera y espesa (la tormenta).
vec3 paintRain(vec3 under, vec2 p, float aa, float heavy) {
  vec2 down = vec2(sin(-0.2), cos(-0.2));
  vec2 fall = vec2(dot(p, vec2(down.y, -down.x)), dot(p, down));
  float far = rainLayer(fall, aa, 6.0, 55.0, vec2(8.0, 14.0), 0.7, 210.0 * heavy, 0.55, 1.0);
  float near = rainLayer(fall, aa, 11.0, 80.0, vec2(16.0, 26.0), 1.3, 320.0 * heavy, 0.45 * heavy, 2.0);
  float drops = (far * 0.4 + near * 0.75) * smoothstep(34.0, 60.0, p.y);
  return under + vec3(0.78, 0.86, 1.0) * drops;
}

// El destello de la tormenta, cada 4,5 s, con otro más flojo poco después.
// cycle dice de qué vuelta es (cada una tiene su relámpago).
float flash(out float cycle) {
  cycle = floor(time / 4.5);
  float since = time - cycle * 4.5 - 0.8;
  if (since < 0.0) return 0.0;
  return exp(-since * 9.0)
    + 0.6 * step(0.16, since) * exp(-(since - 0.16) * 7.0);
}

// La distancia al relámpago de la vuelta cycle: un zigzag de 4 tramos que
// baja de la nube.
float boltDistance(vec2 p, float cycle) {
  float x0 = 120.0 + (hash4(vec2(cycle, 3.0)).x - 0.5) * 30.0;
  vec2 a = vec2(x0, 60.0);
  float best = 1e4;
  for (int i = 1; i <= 4; i++) {
    vec4 jitter = hash4(vec2(cycle, float(i) * 5.0));
    vec2 b = vec2(
      x0 + (jitter.x - 0.5) * 22.0 + (mod(float(i), 2.0) - 0.5) * 12.0,
      60.0 + float(i) * 16.5
    );
    vec2 pa = p - a;
    vec2 ba = b - a;
    float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    best = min(best, length(pa - ba * t));
    a = b;
  }
  return best;
}

// Una capa de copos: celdas de cell unidades con un copo en 3 de cada 4,
// que bajan a speed unidades por segundo balanceándose.
float snowLayer(vec2 p, float cell, float speed, float radius, float seed, float aa) {
  vec2 q = p - vec2(0.0, time * speed);
  vec2 id = floor(q / cell);
  vec4 h = hash4(id + seed * 17.0);
  if (h.x > 0.75) return 0.0;
  vec2 center = (id + 0.2 + 0.6 * h.yz) * cell;
  center.x += sin(time * (0.8 + h.w) + h.y * 6.28) * cell * 0.18;
  float r = radius * (0.6 + 0.6 * h.w);
  return 1.0 - smoothstep(r - aa, r + aa, length(q - center));
}

vec3 sunny(vec2 p, float aa) {
  // Degradado en diagonal, como linear-gradient(150deg, …).
  float t = clamp(dot(p - vec2(SIZE * 0.5), vec2(0.5, 0.866)) / (SIZE * 1.366) + 0.5, 0.0, 1.0);
  vec3 color = t < 0.45
    ? mix(vec3(1.0, 0.835, 0.42), vec3(1.0, 0.604, 0.239), t / 0.45)
    : mix(vec3(1.0, 0.604, 0.239), vec3(0.863, 0.318, 0.161), (t - 0.45) / 0.55);
  return paintSun(color, p, vec2(66.0, 62.0), 34.0, aa);
}

vec3 partlyCloudy(vec2 p, float aa) {
  vec3 color = vertical(vec3(0.561, 0.816, 1.0), vec3(0.227, 0.525, 0.839), p);
  color = paintSun(color, p, vec2(140.0, 54.0), 27.0, aa);
  color = paintCloud(color, p, vec2(160.0 + 4.0 * sin(time * 0.25 + 1.0), 124.0), 22.0, aa, 3.0, vec3(0.97, 0.98, 1.0), vec3(0.78, 0.85, 0.93), 0.85);
  return paintCloud(color, p, vec2(84.0 + 7.0 * sin(time * 0.32), 106.0), 52.0, aa, 1.0, vec3(1.0), vec3(0.8, 0.86, 0.93), 1.0);
}

vec3 cloudy(vec2 p, float aa) {
  vec3 color = vertical(vec3(0.765, 0.808, 0.851), vec3(0.4, 0.467, 0.549), p);
  color = paintCloud(color, p, vec2(58.0 + 6.0 * sin(time * 0.22), 50.0), 40.0, aa, 4.0, vec3(0.93, 0.95, 0.97), vec3(0.72, 0.77, 0.83), 0.8);
  color = paintCloud(color, p, vec2(134.0 + 7.0 * sin(time * 0.27 + 2.0), 76.0), 50.0, aa, 5.0, vec3(0.97, 0.98, 0.99), vec3(0.76, 0.8, 0.86), 1.0);
  return paintCloud(color, p, vec2(64.0 + 5.0 * sin(time * 0.19 + 4.0), 102.0), 38.0, aa, 6.0, vec3(0.9, 0.92, 0.95), vec3(0.68, 0.73, 0.79), 0.92);
}

vec3 rain(vec2 p, float aa) {
  vec3 color = vertical(vec3(0.137, 0.188, 0.286), vec3(0.263, 0.349, 0.478), p);
  color = paintRain(color, p, aa, 1.0);
  return paintCloud(color, p, vec2(100.0 + 5.0 * sin(time * 0.2), 46.0), 62.0, aa, 7.0, vec3(0.49, 0.55, 0.64), vec3(0.33, 0.38, 0.47), 1.0);
}

vec3 storm(vec2 p, float aa) {
  float cycle;
  float light = min(flash(cycle), 1.0);
  vec3 color = vertical(vec3(0.09, 0.071, 0.169), vec3(0.239, 0.192, 0.38), p);
  color += vec3(0.5, 0.45, 0.75) * light * 0.35;
  color = paintRain(color, p, aa, 1.35);
  if (light > 0.02) {
    float d = boltDistance(p, cycle);
    color += vec3(0.85, 0.8, 1.0) * exp(-d / 7.0) * 0.6 * light;
    float core = 1.0 - smoothstep(0.7, 0.7 + 2.0 * aa, d);
    color = mix(color, vec3(1.0, 0.98, 0.85), core * min(light * 1.3, 1.0));
  }
  return paintCloud(color, p, vec2(108.0 + 4.0 * sin(time * 0.3), 44.0), 64.0, aa, 9.0, vec3(0.36, 0.32, 0.5) + light * 0.25, vec3(0.2, 0.17, 0.3) + light * 0.15, 1.0);
}

vec3 snow(vec2 p, float aa) {
  vec3 color = vertical(vec3(0.561, 0.69, 0.847), vec3(0.894, 0.933, 0.976), p);
  color = over(color, vec3(1.0), snowLayer(p, 14.0, 12.0, 1.1, 1.0, aa) * 0.6);
  color = over(color, vec3(1.0), snowLayer(p, 22.0, 20.0, 1.7, 2.0, aa) * 0.85);
  return over(color, vec3(1.0), snowLayer(p, 34.0, 32.0, 2.7, 3.0, aa * 2.0));
}

vec3 fog(vec2 p) {
  vec3 color = vertical(vec3(0.553, 0.592, 0.639), vec3(0.875, 0.89, 0.91), p);
  // Bandas de bruma estiradas a lo ancho, en dos capas que van a distinto
  // ritmo y en sentidos contrarios.
  float near = fbm(vec2(p.x / 120.0 + time * 0.05, p.y / 13.0));
  float far = fbm(vec2(p.x / 90.0 - time * 0.035 + 7.0, p.y / 10.0 + 3.0));
  float bands = smoothstep(0.45, 0.8, near) * 0.5 + smoothstep(0.5, 0.82, far) * 0.35;
  return over(color, vec3(0.97, 0.98, 1.0), bands);
}

vec3 night(vec2 p, float aa) {
  float t = length(p - vec2(144.0, 48.0)) / (SIZE * 1.1);
  vec3 color = mix(
    mix(vec3(0.204, 0.275, 0.549), vec3(0.082, 0.114, 0.29), smoothstep(0.0, 0.45, t)),
    vec3(0.031, 0.043, 0.133),
    smoothstep(0.45, 1.0, t)
  );
  vec2 moonCenter = vec2(140.0, 52.0);
  float moonDistance = length(p - moonCenter);
  float disk = 1.0 - smoothstep(26.0 - aa, 26.0 + aa, moonDistance);
  // Estrellas que titilan, una como mucho en la mitad de las celdas.
  vec2 cell = floor(p / 13.0);
  vec4 h = hash4(cell + 5.0);
  if (h.x < 0.5) {
    vec2 star = (cell + 0.15 + 0.7 * h.yz) * 13.0;
    float radius = 0.45 + 0.7 * h.w;
    float twinkle = 0.55 + 0.45 * sin(time * (1.2 + 2.0 * h.y) + h.z * 6.28);
    float glow = 1.0 - smoothstep(radius * 0.4, radius + aa, length(p - star));
    color = over(color, vec3(1.0, 0.98, 0.9), glow * twinkle * (1.0 - disk));
  }
  color += vec3(0.85, 0.85, 0.7) * exp(-max(moonDistance - 26.0, 0.0) / 22.0) * 0.22;
  // La luna en cuarto creciente: el disco menos otro desplazado.
  float bite = 1.0 - smoothstep(24.0 - aa, 24.0 + aa, length(p - moonCenter - vec2(11.0, -8.0)));
  float craters = noise((p - moonCenter) / 6.0) * 0.08;
  color = over(color, vec3(0.98, 0.95, 0.84) - craters, disk * (1.0 - bite));
  // Una nube tenue cruza despacio.
  vec2 wisp = vec2(mod(time * 5.0 + 40.0, 320.0) - 60.0, 96.0);
  return paintCloud(color, p, wisp, 36.0, aa, 11.0, vec3(0.3, 0.36, 0.58), vec3(0.16, 0.2, 0.38), 0.35);
}

void main() {
  float unit = side / SIZE;
  float aa = 1.0 / unit;
  vec2 p = vec2(gl_FragCoord.x, side - gl_FragCoord.y) / unit;
  vec3 color;
  if (design == 0) color = sunny(p, aa);
  else if (design == 1) color = partlyCloudy(p, aa);
  else if (design == 2) color = cloudy(p, aa);
  else if (design == 3) color = rain(p, aa);
  else if (design == 4) color = storm(p, aa);
  else if (design == 5) color = snow(p, aa);
  else if (design == 6) color = fog(p);
  else color = night(p, aa);
  // Un poco de ruido para que los degradados no salgan a escalones.
  gl_FragColor = vec4(color + (hash1(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;
